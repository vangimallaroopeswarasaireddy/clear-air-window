"""README edge-case matrix, numbered as in section 12.

Case 8 (duplicate writes) and the ingestion half of case 7 (run logged as
partial or failed) belong to ``backend/ingestor`` and are not covered here.
"""

from __future__ import annotations

import pytest

from backend.api import schemas
from backend.core import models
from backend.core.confidence import evaluate_ground
from backend.core.distance import haversine_km
from backend.core.recommendations import compare_grounds
from tests.core_builders import GASES, NOW, model_value, station


def test_case_01_fresh_nearby_station() -> None:
    ground = evaluate_ground("g", [station(0.8, 15, **GASES)], NOW)
    assert (ground.confidenceScore, ground.sourceType.value) == (100, "ground_station")


def test_case_02_fresh_distant_station() -> None:
    ground = evaluate_ground("g", [station(18, 15)], NOW)
    assert ground.breakdown.proximity == pytest.approx(9.63, abs=0.05)
    assert ground.breakdown.freshness == 35
    assert ground.nearestStationDistanceKm == 18
    assert "18.0 km" in ground.reason


def test_case_03_old_nearby_station() -> None:
    ground = evaluate_ground("g", [station(1.5, 420)], NOW)
    assert ground.breakdown.freshness == 0
    assert (ground.confidenceScore, ground.confidenceBand.value) == (35, "LOW")


def test_case_04_old_distant_station_cannot_beat_fresh_ground() -> None:
    old = evaluate_ground("old", [station(18, 300, pm25=30, pm10=None)], NOW)
    fresh = evaluate_ground("fresh", [station(1, 15, pm25=75)], NOW)
    assert (old.confidenceScore, old.confidenceBand.value) == (39, "LOW")
    result = compare_grounds([old, fresh])
    assert result.winnerGroundId != "old"
    assert result.verdict.value == "CAUTION"


def test_case_05_missing_pm25_or_both() -> None:
    pm10_only = evaluate_ground("g", [station(1, 15, pm25=None)], NOW)
    assert pm10_only.breakdown.completeness == 3
    assert pm10_only.estimatedPm25 is None
    assert "Not reported: PM2.5." in pm10_only.disclosures

    neither = evaluate_ground("g", [station(1, 15, pm25=None, pm10=None, **GASES)], NOW)
    assert (neither.confidenceScore, neither.confidenceBand.value) == (25, "INSUFFICIENT")
    assert neither.verdict.value == "INSUFFICIENT"


@pytest.mark.parametrize("age", [None, -30])
def test_case_06_missing_or_future_timestamp(age: float | None) -> None:
    ground = evaluate_ground("g", [station(1, age)], NOW)
    assert ground.breakdown.freshness == 0
    assert (ground.confidenceScore, ground.confidenceBand.value) == (20, "INSUFFICIENT")


def test_case_07_outage_serves_prior_reading_with_its_real_age() -> None:
    ground = evaluate_ground("g", [station(1, 200, pm25=66)], NOW)
    assert ground.estimatedPm25 == 66
    assert ground.freshnessTier.value == "STALE"
    assert ground.lastReportedAgo == "3 hrs 20 min ago"


def test_case_09_invalid_coordinates() -> None:
    for lat in (99.0, float("nan")):
        with pytest.raises(ValueError):
            haversine_km(lat, 77.2, 28.6, 77.2)


def test_case_10_no_station_within_50_km() -> None:
    ground = evaluate_ground("g", [station(51, 10)], NOW, fallback=model_value())
    assert (ground.confidenceScore, ground.confidenceBand.value) == (35, "LOW")
    assert ground.sourceType.value == "model_fallback"
    assert ground.estimatedPm25 == 70
    assert any("not a ground station" in text for text in ground.disclosures)


def test_case_11_conflicting_fresh_pair() -> None:
    pair = [station(1, 15, pm25=40, station_id="A"), station(1, 15, pm25=110, station_id="B")]
    ground = evaluate_ground("g", pair, NOW)
    assert ground.breakdown.disagreementPenalty == pytest.approx(-13.46, abs=0.05)
    assert ground.disagreementFlag


def test_case_12_fresher_station_dominates_at_equal_distance() -> None:
    pair = [station(2, 15, pm25=60, station_id="NEW"), station(2, 180, pm25=80, station_id="OLD")]
    ground = evaluate_ground("g", pair, NOW)
    shares = {c.stationId: c.weightShare for c in ground.contributors}
    assert shares["NEW"] > 0.75
    assert ground.estimatedPm25 < 65


def test_results_fit_the_api_response_models() -> None:
    for name in ("ConfidenceBand", "FreshnessTier", "SourceType", "VerdictCode"):
        core_values = {item.value for item in getattr(models, name)}
        assert core_values == {item.value for item in getattr(schemas, name)}

    readings = [station(1, 15, station_id="A"), station(6, 90, station_id="B")]
    for ground in (
        evaluate_ground("g", readings, NOW),
        evaluate_ground("g", [], NOW, fallback=model_value()),
        evaluate_ground("g", [], NOW),
    ):
        data = ground.model_dump(mode="json")
        entry = schemas.CompareGroundEntry(groundName="Test Ground", city="Test City", **data)
        assert entry.confidenceScore == ground.confidenceScore
        schemas.GroundSnapshotSummary(**data)
        schemas.ConfidenceDetailResponse(simulation=schemas.SimulationState(), **data)
        schemas.LatestObservationResponse(
            simulation=schemas.SimulationState(), sourceAttributions=[], **data
        )
