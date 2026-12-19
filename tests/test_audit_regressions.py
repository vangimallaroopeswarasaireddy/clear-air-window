"""Regression tests covering bugs and security guards found in full-repo audit."""

from __future__ import annotations

import logging
from datetime import UTC, datetime, timedelta
from unittest.mock import MagicMock

import httpx
import pytest
from botocore.exceptions import ClientError
from fastapi.testclient import TestClient

from backend.adapters import dynamodb_repo as ddb_mod
from backend.adapters import open_meteo_client, openaq_client
from backend.api import deps
from backend.api.main import _parse_ground_ids, _parse_stale_station_ids, create_app
from backend.api.schemas import GroundCreateRequest, GroundUpdateRequest
from backend.core.confidence import AgedStation, weighted_pm25
from backend.core.models import (
    ConfidenceBand,
    ConfidenceBreakdown,
    ForecastHour,
    FreshnessTier,
    GroundEvaluation,
    IndicativeBand,
    Pollutants,
    SourceType,
    StationReading,
    VerdictCode,
)
from backend.core.recommendations import compare_grounds
from backend.core.windows import rank_practice_slots
from backend.ingestor import handler as ingestor_handler
from backend.ingestor import pipeline
from tests.ingestor_fakes import FakeTable

NOW = datetime(2026, 12, 19, 6, 0, tzinfo=UTC)


def _eval(
    ground_id: str,
    pm25: float | None,
    score: int,
    *,
    verdict: VerdictCode = VerdictCode.MORE_FAVOURABLE,
    band: ConfidenceBand = ConfidenceBand.HIGH,
    cpcb: str = "Good",
    caps: list[str] | None = None,
) -> GroundEvaluation:
    return GroundEvaluation(
        groundId=ground_id,
        estimatedPm25=pm25,
        confidenceScore=score,
        confidenceBand=band,
        freshnessTier=FreshnessTier.VERY_FRESH,
        sourceType=SourceType.GROUND_STATION,
        verdict=verdict,
        verdictLabel=verdict.value,
        indicativeCpcbBand=IndicativeBand(band=cpcb, aqiRange="0-50"),
        observedAtUtc=NOW,
        ingestedAtUtc=NOW,
        lastReportedAgo="Just now",
        breakdown=ConfidenceBreakdown(
            proximity=25.0,
            freshness=25.0,
            completeness=15.0,
            reliability=15.0,
            disagreementPenalty=0.0,
            activeCaps=caps or [],
        ),
        disagreementFlag=False,
        disclosures=[],
        contributors=[],
        readings=Pollutants(pm25=pm25),
        reason="Test evaluation.",
    )


def test_use_inmemory_repo_production_guards(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.delenv("USE_INMEMORY_REPO", raising=False)
    monkeypatch.delenv("AWS_LAMBDA_FUNCTION_NAME", raising=False)
    monkeypatch.delenv("DYNAMODB_TABLE", raising=False)
    assert deps.use_inmemory_repo() is True

    monkeypatch.setenv("DYNAMODB_TABLE", "ClearAirTable")
    assert deps.use_inmemory_repo() is False

    monkeypatch.delenv("DYNAMODB_TABLE", raising=False)
    monkeypatch.setenv("AWS_LAMBDA_FUNCTION_NAME", "api-fn")
    assert deps.use_inmemory_repo() is False

    monkeypatch.setenv("USE_INMEMORY_REPO", "true")
    with pytest.raises(RuntimeError, match="forbidden inside AWS Lambda"):
        deps.use_inmemory_repo()


def test_allowed_origins_rejects_wildcards_and_lambda_localhost_fallback(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    monkeypatch.setenv("AWS_LAMBDA_FUNCTION_NAME", "api-fn")
    monkeypatch.setenv("ALLOWED_ORIGINS", "*,https://*.example.com")
    assert deps.get_allowed_origins() == []

    monkeypatch.setenv(
        "ALLOWED_ORIGINS",
        "https://clear-air-window-axt9ih.amplify.app/,https://*.bad.example",
    )
    assert deps.get_allowed_origins() == [
        "https://clear-air-window-axt9ih.amplify.app"
    ]


def test_admin_key_ignores_env_override_in_lambda(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    deps._fetch_ssm_parameter.cache_clear()
    monkeypatch.setenv("AWS_LAMBDA_FUNCTION_NAME", "api-fn")
    monkeypatch.setenv("ADMIN_API_KEY", "local-override-should-be-ignored")
    monkeypatch.setenv("ADMIN_API_KEY_PARAM", "/clear-air/admin-api-key")
    monkeypatch.setattr(deps, "_fetch_ssm_parameter", lambda *_: "ssm-secret-value")
    assert deps.get_admin_api_key() == "ssm-secret-value"


def test_unhandled_500_hides_secret_from_logs_and_sets_cors(
    monkeypatch: pytest.MonkeyPatch,
    caplog: pytest.LogCaptureFixture,
) -> None:
    monkeypatch.setenv("USE_INMEMORY_REPO", "true")
    monkeypatch.setenv("ALLOWED_ORIGINS", "https://clear-air-window-axt9ih.amplify.app")
    store = deps.InMemoryGroundStore()
    store.list_grounds = MagicMock(side_effect=RuntimeError("LEAKED_SECRET_TOKEN_999"))  # type: ignore[method-assign]

    app = create_app()
    app.dependency_overrides[deps.get_repository] = lambda: store

    with (
        caplog.at_level(logging.ERROR),
        TestClient(app, raise_server_exceptions=False) as client,
    ):
        resp = client.get(
            "/v1/grounds",
            headers={"Origin": "https://clear-air-window-axt9ih.amplify.app"},
        )

    assert resp.status_code == 500
    assert resp.json()["error"]["code"] == "INTERNAL_ERROR"
    assert (
        resp.headers.get("access-control-allow-origin")
        == "https://clear-air-window-axt9ih.amplify.app"
    )
    assert "LEAKED_SECRET_TOKEN_999" not in caplog.text


def test_dynamodb_client_error_returns_sanitized_503(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    monkeypatch.setenv("USE_INMEMORY_REPO", "true")
    monkeypatch.setenv("ALLOWED_ORIGINS", "http://localhost:5173")
    store = deps.InMemoryGroundStore()
    store.list_grounds = MagicMock(  # type: ignore[method-assign]
        side_effect=ClientError(
            {"Error": {"Code": "ProvisionedThroughputExceededException", "Message": "secret"}},
            "Query",
        )
    )
    app = create_app()
    app.dependency_overrides[deps.get_repository] = lambda: store

    with TestClient(app, raise_server_exceptions=False) as client:
        resp = client.get("/v1/grounds", headers={"Origin": "http://localhost:5173"})

    assert resp.status_code == 503
    assert resp.json()["error"]["code"] == "DATABASE_UNAVAILABLE"
    assert resp.headers.get("access-control-allow-origin") == "http://localhost:5173"


def test_validation_guards_empty_update_ground_ids_stale_ids_and_window_overflow(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    with pytest.raises(ValueError, match="At least one field"):
        GroundUpdateRequest()

    with pytest.raises(deps.APIError) as exc_short:
        _parse_ground_ids("a", 1, 4)
    assert exc_short.value.status_code == 422

    with pytest.raises(deps.APIError) as exc_newline:
        _parse_ground_ids("ab\ncd", 1, 4)
    assert exc_newline.value.status_code == 422

    with pytest.raises(deps.APIError) as exc_stale_len:
        _parse_stale_station_ids("1," * 300)
    assert exc_stale_len.value.status_code == 422

    with pytest.raises(deps.APIError) as exc_stale_cnt:
        _parse_stale_station_ids(",".join(f"s{i}" for i in range(25)))
    assert exc_stale_cnt.value.status_code == 422

    monkeypatch.setenv("USE_INMEMORY_REPO", "true")
    store = deps.InMemoryGroundStore()
    store.create_ground(
        GroundCreateRequest(
            groundId="chepauk-chennai",
            name="Chepauk",
            city="Chennai",
            lat=13.0628,
            lon=80.2793,
        )
    )
    app = create_app()
    app.dependency_overrides[deps.get_repository] = lambda: store
    with TestClient(app, raise_server_exceptions=False) as client:
        resp = client.get(
            "/v1/recommendations",
            params={
                "groundIds": "chepauk-chennai",
                "windowStartUtc": "0001-01-01T00:00:00+05:00",
            },
        )
    assert resp.status_code == 422
    assert resp.json()["error"]["code"] == "VALIDATION_ERROR"


def test_beats_does_not_award_dirtier_ground_at_low_pm25() -> None:
    cleaner = _eval("ground-a", 20.0, 71)
    dirtier = _eval("ground-b", 25.0, 100)
    result = compare_grounds([cleaner, dirtier])
    assert result.winnerGroundId != "ground-b"


def test_weighted_pm25_rejects_duplicate_station_ids() -> None:
    s1 = AgedStation(
        reading=StationReading(
            stationId="S1",
            provider="openaq",
            distanceKm=2.0,
            isMonitor=True,
            pm25=50.0,
            observedAtUtc=NOW,
            ingestedAtUtc=NOW,
        ),
        age_min=10.0,
        simulated=False,
    )
    with pytest.raises(ValueError, match="Duplicate stationId"):
        weighted_pm25([s1, s1])


def test_windows_band_matches_rounded_mean_pm25() -> None:
    start = NOW + timedelta(hours=1)  # 12:30 IST (within practice hours)
    hourly = [
        ForecastHour(targetHourUtc=start, pm25=30.49),
        ForecastHour(targetHourUtc=start + timedelta(hours=1), pm25=30.49),
    ]
    slots = rank_practice_slots(hourly, NOW, slot_length_hrs=2, practice_hours_only=False)
    assert slots[0].meanPm25 == 30.5
    assert slots[0].indicativeCpcbBand.band == "Satisfactory"


def test_upstream_clients_validate_json_and_retry_503(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    monkeypatch.setenv("OPENAQ_API_KEY", "test-key")
    openaq_client.get_api_key.cache_clear()
    monkeypatch.setattr(openaq_client.time, "sleep", lambda *_: None)
    monkeypatch.setattr(open_meteo_client.time, "sleep", lambda *_: None)

    req = httpx.Request("GET", "https://api.openaq.org/v3/locations")
    calls = {"n": 0}

    def fake_openaq(*_args, **_kwargs):
        calls["n"] += 1
        if calls["n"] == 1:
            return httpx.Response(503, request=req)
        return httpx.Response(200, json={"results": [{"id": 1}]}, request=req)

    monkeypatch.setattr(openaq_client.httpx, "get", fake_openaq)
    assert openaq_client.make_request("locations") == [{"id": 1}]
    assert calls["n"] == 2

    monkeypatch.setattr(
        openaq_client.httpx,
        "get",
        lambda *_a, **_kw: httpx.Response(200, json=["not-a-dict"], request=req),
    )
    with pytest.raises(TypeError, match="JSON object"):
        openaq_client.make_request("locations")

    monkeypatch.setattr(
        openaq_client.httpx,
        "get",
        lambda *_a, **_kw: httpx.Response(200, json={"results": "bad"}, request=req),
    )
    with pytest.raises(TypeError, match="must be a list"):
        openaq_client.make_request("locations")

    meteo_req = httpx.Request("GET", open_meteo_client.BASE_URL)
    monkeypatch.setattr(
        open_meteo_client.httpx,
        "get",
        lambda *_a, **_kw: httpx.Response(200, json=[], request=meteo_req),
    )
    with pytest.raises(TypeError, match="JSON object"):
        open_meteo_client.get_air_quality_forecast(13.0, 80.2)

    openaq_client.get_api_key.cache_clear()


def test_pipeline_guards_malformed_datetime_and_utc_offset() -> None:
    meta = {
        "stationId": "10",
        "name": "Test Station",
        "isMonitor": True,
        "isMobile": False,
    }
    rows = pipeline.normalize_station(
        meta,
        {"100": {"name": "pm25", "units": "ug/m3"}},
        [{"sensorsId": 100, "value": 42.0, "datetime": "malformed"}],
        now=NOW,
    )
    assert rows == []

    with pytest.raises(ValueError, match="UTC forecast times"):
        pipeline.normalize_forecast(
            13.0,
            80.2,
            data={"hourly": {"time": []}, "hourly_units": {}},
            now=NOW,
        )

    assert pipeline._cache_current(
        {"sensorMap": {"1": {"name": "pm25"}}, "sensorMapUpdatedAtUtc": "not-a-date"},
        NOW,
    ) is False

    repo = MagicMock()
    existing_meta = {
        "stationId": "10",
        "name": "Test",
        "lat": 13.0,
        "lon": 80.2,
        "sensorMap": {"1": {"name": "pm25", "units": "ug/m3"}},
        "sensorMapUpdatedAtUtc": "2020-01-01T00:00:00Z",
    }
    repo.station_meta.return_value = existing_meta
    updated = pipeline.cached_station_metadata(
        repo,
        {"id": 10, "name": "Test", "coordinates": {"latitude": 13.0, "longitude": 80.2}},
        call=lambda _lid: [],
    )
    assert updated["sensorMap"] == existing_meta["sensorMap"]


def test_ingestor_lease_is_50s_and_partial_nearby_does_not_wipe_links() -> None:
    table = FakeTable()
    repo = ddb_mod.DynamoDBRepository(table=table)
    assert ingestor_handler._lease(repo, NOW) is True
    assert ingestor_handler._lease(repo, NOW + timedelta(seconds=40)) is False
    assert ingestor_handler._lease(repo, NOW + timedelta(seconds=50)) is True

    ground = repo.create_ground(
        GroundCreateRequest(
            groundId="test-oval",
            name="Test Oval",
            city="Chennai",
            lat=13.06,
            lon=80.28,
        )
    ).ground
    version = ddb_mod.iso_utc(ground.updatedAtUtc)
    # Write generation 1 (active)
    repo.put_item(
        "GROUND#test-oval",
        "NEARBY#gen1#001.00#101",
        {"stationId": "101", "distanceKm": 1.0, "groundVersion": version, "generation": "gen1"},
    )
    repo.put_item(
        "GROUND#test-oval",
        "BINDINGS#CURRENT",
        {"groundVersion": version, "generation": "gen1"},
    )
    # Simulate partial write of generation 2 before flipping BINDINGS#CURRENT
    repo.put_item(
        "GROUND#test-oval",
        "NEARBY#gen2#001.00#202",
        {"stationId": "202", "distanceKm": 1.0, "groundVersion": version, "generation": "gen2"},
    )
    assert [row["stationId"] for row in repo._links(ground)] == ["101"]


def test_dynamodb_repo_ttl_overfetch_provider_filter_future_rows_and_insufficient_window(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    table = FakeTable()
    repo = ddb_mod.DynamoDBRepository(table=table)
    fixed_now = NOW
    monkeypatch.setattr(ddb_mod, "utc_now", lambda: fixed_now)

    # 1. Expired TTL items must not starve health_check into 1-item sequential queries.
    expired_ttl = int((fixed_now - timedelta(hours=1)).timestamp())
    for i in range(5):
        repo.put_item(
            "SYSTEM#INGEST",
            f"RUN#2026-12-19T05:0{i}:00Z#exp{i}",
            {"completedAtUtc": f"2026-12-19T05:0{i}:00Z", "ttl": expired_ttl},
        )
    repo.put_item(
        "SYSTEM#INGEST",
        "RUN#2026-12-19T04:00:00Z#live",
        {"completedAtUtc": "2026-12-19T04:00:00Z"},
    )
    ok, last = repo.health_check()
    assert ok is True
    assert last == datetime(2026, 12, 19, 4, 0, tzinfo=UTC)

    # 2. Provider prefix collision ("openaq_alt" vs "openaq") must not collide.
    obs_ts = ddb_mod.iso_utc(fixed_now - timedelta(minutes=15))
    base_row = {
        "stationId": "S1",
        "stationName": "S1",
        "provider": "openaq",
        "sourceType": "ground_station",
        "units": "ug/m3",
        "observedAtUtc": obs_ts,
        "ingestedAtUtc": ddb_mod.iso_utc(fixed_now),
        "anomalyFlags": [],
        "pm25": 40.0,
        "pm10": None,
        "no2": None,
        "so2": None,
        "co": None,
        "o3": None,
    }
    assert repo.store_observation(base_row) is True
    assert repo.store_observation({**base_row, "provider": "openaq_alt", "pm10": 99.0}) is True
    assert repo.store_observation({**base_row, "pm10": 75.0}) is True

    # 3. 25 future-skewed rows must not hide a valid 8-hour-old historic reading.
    for i in range(25):
        future_ts = ddb_mod.iso_utc(fixed_now + timedelta(hours=1 + i))
        repo.put_item(
            "STATION#S2",
            f"OBS#{future_ts}#openaq",
            {**base_row, "stationId": "S2", "observedAtUtc": future_ts},
        )
    valid_old_ts = ddb_mod.iso_utc(fixed_now - timedelta(hours=8))
    repo.put_item(
        "STATION#S2",
        f"OBS#{valid_old_ts}#openaq",
        {**base_row, "stationId": "S2", "observedAtUtc": valid_old_ts, "pm25": 55.0},
    )
    latest = repo._latest("S2", now=fixed_now)
    assert latest is not None
    assert latest["pm25"] == 55.0

    # 4. windowStartUtc preserves INSUFFICIENT when no ground/forecast evidence exists.
    repo.create_ground(
        GroundCreateRequest(
            groundId="empty-ground",
            name="Empty Ground",
            city="Chennai",
            lat=13.0,
            lon=80.2,
        )
    )
    rec = repo.get_recommendations(
        ground_ids=["empty-ground"],
        window_start_utc=fixed_now + timedelta(hours=2),
        duration_hrs=2,
        stale_station_ids=[],
        age_offset_mins=0,
    )
    assert rec.verdict == VerdictCode.INSUFFICIENT
    assert rec.winnerGroundId is None
