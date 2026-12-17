"""README edge cases 7 (provider outage) and 8 (duplicate observations).

These run the real ingestor and repository against an in-memory table, with the
OpenAQ and Open-Meteo calls replaced. Nothing here uses AWS or the network.
"""

from __future__ import annotations

from dataclasses import dataclass, field
from datetime import UTC, datetime, timedelta
from typing import Any

import httpx
import pytest

from backend.adapters.dynamodb_repo import DynamoDBRepository
from backend.adapters.open_meteo_client import OpenMeteoRateLimitError
from backend.adapters.openaq_client import OpenAQRateLimitError
from backend.api.schemas import GroundCreateRequest
from backend.ingestor import handler as ingestor
from tests.ingestor_fakes import (
    FakeTable,
    open_meteo_forecast,
    openaq_latest,
    openaq_location,
)

GROUND_ID = "test-ground"
STATION_ID = 101
SECRET_TEXT = "https://api.example.test/?key=do-not-store"


@dataclass
class Ingestion:
    """One seeded ground, plus the provider replies for the next run."""

    monkeypatch: pytest.MonkeyPatch
    table: FakeTable = field(default_factory=FakeTable)
    observed_at: datetime = field(
        default_factory=lambda: datetime.now(UTC) - timedelta(minutes=200)
    )

    def __post_init__(self) -> None:
        self.repo = DynamoDBRepository(table=self.table)
        self.repo.create_ground(
            GroundCreateRequest(
                groundId=GROUND_ID, name="Test Ground", city="Test City", lat=28.6, lon=77.2
            )
        )
        self.monkeypatch.setattr(ingestor, "get_dynamodb_repository", lambda: self.repo)
        self.restore()

    def restore(self) -> None:
        self.set_reading(pm25=66.0, pm10=120.0)
        self._reply("get_nearby_stations", [openaq_location(STATION_ID, 28.61, 77.2)])
        self._reply("get_station_sensors", [])
        self._reply("get_air_quality_forecast", open_meteo_forecast())

    def set_reading(self, pm25: float, pm10: float) -> None:
        latest = openaq_latest(STATION_ID, self.observed_at, pm25, pm10)
        self._reply("get_latest_measurements", latest)

    def fail(self, function: str, error: Exception) -> None:
        def raise_error(*_args: object) -> None:
            raise error

        self.monkeypatch.setattr(ingestor, function, raise_error)

    def _reply(self, function: str, value: object) -> None:
        self.monkeypatch.setattr(ingestor, function, lambda *_args: value)

    def run(self) -> tuple[dict[str, Any], dict[str, dict[str, Any]]]:
        """Run once and return the result with each provider's statistics."""
        self.table.release_ingestion_lock()
        result = ingestor.handler({}, None)
        return result, {stats["provider"]: stats for stats in result["providers"]}


@pytest.fixture
def ingestion(monkeypatch: pytest.MonkeyPatch) -> Ingestion:
    return Ingestion(monkeypatch)


def test_normal_run_stores_station_and_forecast_data(ingestion: Ingestion) -> None:
    result, providers = ingestion.run()
    assert result["status"] == "ok"
    assert providers["openaq"]["recordsWritten"] == 1
    assert providers["open_meteo"]["recordsWritten"] == 6


@pytest.mark.parametrize(
    "error", [httpx.ConnectError(SECRET_TEXT), OpenAQRateLimitError(SECRET_TEXT)]
)
def test_case_07_openaq_outage_keeps_forecast_and_is_logged(
    ingestion: Ingestion, error: Exception
) -> None:
    ingestion.fail("get_nearby_stations", error)
    result, providers = ingestion.run()

    assert result["status"] == "partial"
    assert providers["open_meteo"]["status"] == "ok"
    assert providers["open_meteo"]["recordsWritten"] == 6

    status = ingestion.repo.get_ingestion_status(limit=20)
    logged = {run.provider: run for run in status.runs}
    assert logged["openaq"].status == "failed"
    assert logged["openaq"].httpErrors == 1
    assert logged["openaq"].errorSummary == type(error).__name__
    assert logged["open_meteo"].status == "ok"

    sources = {provider.providerId: provider for provider in status.providers}
    assert sources["openaq"].lastErrorUtc is not None
    assert sources["openaq"].lastOkUtc is None
    assert sources["open_meteo"].lastOkUtc is not None


@pytest.mark.parametrize(
    "error", [httpx.ReadTimeout(SECRET_TEXT), OpenMeteoRateLimitError(SECRET_TEXT)]
)
def test_case_07_forecast_outage_keeps_station_readings(
    ingestion: Ingestion, error: Exception
) -> None:
    ingestion.fail("get_air_quality_forecast", error)
    result, providers = ingestion.run()

    assert result["status"] == "partial"
    assert providers["open_meteo"]["status"] == "failed"
    assert providers["open_meteo"]["httpErrors"] == 1
    assert providers["openaq"]["status"] == "ok"
    assert len(ingestion.table.observations()) == 1


def test_case_07_outage_serves_stored_reading_with_its_real_age(ingestion: Ingestion) -> None:
    ingestion.run()
    stored = ingestion.table.observations()
    ingestion.fail("get_nearby_stations", httpx.ConnectError(SECRET_TEXT))
    ingestion.run()

    assert ingestion.table.observations() == stored
    latest = ingestion.repo.get_latest_observation(GROUND_ID, [], 0)
    assert latest.estimatedPm25 == 66
    assert latest.sourceType.value == "ground_station"
    assert latest.observedAtUtc == ingestion.observed_at
    assert latest.freshnessTier.value == "STALE"
    assert latest.lastReportedAgo == "3 hrs 20 min ago"


def test_case_07_both_providers_down_is_failed_and_invents_nothing(ingestion: Ingestion) -> None:
    ingestion.fail("get_nearby_stations", httpx.ConnectError(SECRET_TEXT))
    ingestion.fail("get_air_quality_forecast", httpx.ConnectError(SECRET_TEXT))
    result, _ = ingestion.run()

    assert result["status"] == "failed"
    assert {run.status for run in ingestion.repo.get_ingestion_status(20).runs} == {"failed"}
    assert ingestion.table.observations() == {}
    latest = ingestion.repo.get_latest_observation(GROUND_ID, [], 0)
    assert latest.estimatedPm25 is None
    assert latest.sourceType.value == "unavailable"
    assert SECRET_TEXT not in repr(ingestion.table.items)


def test_case_07_recovers_on_the_next_run(ingestion: Ingestion) -> None:
    ingestion.fail("get_nearby_stations", httpx.ConnectError(SECRET_TEXT))
    ingestion.run()
    ingestion.restore()
    result, providers = ingestion.run()
    assert result["status"] == "ok"
    assert providers["openaq"]["recordsWritten"] == 1


def test_case_08_exact_duplicate_is_skipped_and_counted(ingestion: Ingestion) -> None:
    ingestion.run()
    stored = ingestion.table.observations()
    result, providers = ingestion.run()

    assert result["status"] == "ok"
    assert providers["openaq"]["recordsWritten"] == 0
    assert providers["openaq"]["duplicatesSkipped"] == 1
    assert ingestion.table.observations() == stored

    runs = ingestion.repo.get_ingestion_status(limit=20).runs
    assert sorted(run.duplicatesSkipped for run in runs if run.provider == "openaq") == [0, 1]
    assert ingestion.repo.get_observation_history(GROUND_ID, hours=24).count == 1


def test_case_08_newer_reading_is_stored_separately(ingestion: Ingestion) -> None:
    ingestion.run()
    ingestion.observed_at += timedelta(minutes=180)
    ingestion.set_reading(pm25=72.0, pm10=130.0)
    _, providers = ingestion.run()

    assert providers["openaq"]["recordsWritten"] == 1
    assert providers["openaq"]["duplicatesSkipped"] == 0
    assert ingestion.repo.get_observation_history(GROUND_ID, hours=24).count == 2
    assert ingestion.repo.get_latest_observation(GROUND_ID, [], 0).estimatedPm25 == 72
