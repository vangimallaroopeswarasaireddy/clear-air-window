"""The seven README scoring examples (V1-V7) and scoring rules around them."""

from __future__ import annotations

import ast
import math
from pathlib import Path

import pytest
from pydantic import ValidationError

from backend.core.confidence import evaluate_ground, proximity_points
from backend.core.cpcb_bands import pm25_band
from backend.core.models import GroundEvaluation, StationReading
from tests.core_builders import GASES, NOW, model_value, station

CORE_DIR = Path(__file__).resolve().parents[1] / "backend" / "core"


def _assert_factors(
    ground: GroundEvaluation, p: float, f: float, m: float, r: float, d: float = 0.0
) -> None:
    b = ground.breakdown
    actual = (b.proximity, b.freshness, b.completeness, b.reliability, b.disagreementPenalty)
    assert actual == pytest.approx((p, f, m, r, d), abs=0.05)


def _assert_score(ground: GroundEvaluation, score: int, band: str) -> None:
    assert (ground.confidenceScore, ground.confidenceBand.value) == (score, band)


def test_v1_fresh_nearby_complete_reference() -> None:
    ground = evaluate_ground("g", [station(0.8, 15, **GASES)], NOW)
    _assert_factors(ground, 35, 35, 15, 15)
    _assert_score(ground, 100, "HIGH")


def test_v2_distant_four_hours_old() -> None:
    ground = evaluate_ground("g", [station(12, 240)], NOW)
    _assert_factors(ground, 16.98, 10.5, 10, 15)
    _assert_score(ground, 52, "MEDIUM")


def test_v3_distant_old_pm25_only() -> None:
    ground = evaluate_ground("g", [station(18, 300, pm10=None)], NOW)
    _assert_factors(ground, 9.63, 7, 7, 15)
    _assert_score(ground, 39, "LOW")


def test_v4_expired_reading_is_capped() -> None:
    ground = evaluate_ground("g", [station(1.5, 420)], NOW)
    _assert_factors(ground, 34.13, 0, 10, 15)
    _assert_score(ground, 35, "LOW")
    assert ground.breakdown.activeCaps == ["NEAREST_OBSERVATION_EXPIRED"]
    assert ground.estimatedPm25 is None


def test_v5_model_fallback_is_capped() -> None:
    ground = evaluate_ground("g", [], NOW, fallback=model_value(age_min=120))
    _assert_factors(ground, 0, 21.88, 15, 6)
    _assert_score(ground, 35, "LOW")
    assert ground.sourceType.value == "model_fallback"


def test_v6_conflicting_fresh_pair() -> None:
    pair = [station(1, 15, pm25=40, station_id="A"), station(1, 15, pm25=110, station_id="B")]
    ground = evaluate_ground("g", pair, NOW)
    _assert_factors(ground, 35, 35, 10, 15, -13.46)
    _assert_score(ground, 82, "HIGH")
    assert ground.disagreementFlag


def test_v7_missing_timestamp_is_capped() -> None:
    ground = evaluate_ground("g", [station(1, None, pm10=None)], NOW)
    _assert_factors(ground, 35, 0, 7, 15)
    _assert_score(ground, 20, "INSUFFICIENT")


@pytest.mark.parametrize(
    ("km", "points"), [(0, 35), (1, 35), (5, 28), (15, 12.25), (25, 3.5), (50, 0), (60, 0)]
)
def test_proximity_curve_points(km: float, points: float) -> None:
    assert proximity_points(km) == pytest.approx(points)


def test_confidence_ignores_how_polluted_the_air_is() -> None:
    clean = evaluate_ground("g", [station(2, 20, pm25=15)], NOW)
    polluted = evaluate_ground("g", [station(2, 20, pm25=310)], NOW)
    assert clean.confidenceScore == polluted.confidenceScore
    assert clean.breakdown == polluted.breakdown
    assert (clean.indicativeCpcbBand.band, polluted.indicativeCpcbBand.band) == ("Good", "Severe")


def test_source_reliability_levels() -> None:
    def reliability(**kwargs: object) -> float:
        return evaluate_ground("g", [station(1, 10, **kwargs)], NOW).breakdown.reliability

    assert reliability() == 15
    assert reliability(is_monitor=False) == 9
    assert reliability(is_monitor=False, isVerified=False) == 3
    assert reliability(isMobile=True) == 3


def test_weighted_estimate_matches_formula() -> None:
    pair = [
        station(1, 30, pm25=50, station_id="A"),
        station(4, 60, pm25=70, station_id="B"),
    ]
    ground = evaluate_ground("g", pair, NOW)
    wa, wb = math.exp(-30 / 120) / 1.5**2, math.exp(-60 / 120) / 4.5**2
    assert ground.estimatedPm25 == pytest.approx((wa * 50 + wb * 70) / (wa + wb), abs=0.05)
    assert sum(c.weightShare for c in ground.contributors) == pytest.approx(1, abs=0.001)


def test_expired_station_has_no_weight() -> None:
    pair = [
        station(1, 400, pm25=10, station_id="OLD"),
        station(6, 20, pm25=80, station_id="NEW"),
    ]
    ground = evaluate_ground("g", pair, NOW)
    assert ground.estimatedPm25 == 80
    assert {c.stationId: c.weightShare for c in ground.contributors} == {"OLD": 0, "NEW": 1}


def test_no_data_at_all() -> None:
    ground = evaluate_ground("g", [], NOW)
    _assert_score(ground, 0, "INSUFFICIENT")
    assert ground.sourceType.value == "unavailable"
    assert ground.verdict.value == "INSUFFICIENT"
    assert ground.lastReportedAgo == "No data"


@pytest.mark.parametrize(
    ("pm25", "band"),
    [
        (0, "Good"),
        (30.4, "Good"),
        (30.5, "Satisfactory"),
        (60, "Satisfactory"),
        (90, "Moderate"),
        (91, "Poor"),
        (121, "Very Poor"),
        (250, "Very Poor"),
        (251, "Severe"),
        (None, "Unavailable"),
    ],
)
def test_cpcb_band_boundaries(pm25: float | None, band: str) -> None:
    assert pm25_band(pm25).band == band


@pytest.mark.parametrize("bad", [-1, math.nan, math.inf])
def test_invalid_concentrations_are_rejected(bad: float) -> None:
    with pytest.raises(ValidationError):
        StationReading(stationId="X", distanceKm=1, isMonitor=True, pm25=bad)


def test_core_imports_only_pure_python_modules() -> None:
    allowed = {
        "__future__", "backend", "collections", "dataclasses", "datetime", "enum",
        "itertools", "math", "pydantic", "typing",
    }
    for path in CORE_DIR.glob("*.py"):
        for node in ast.walk(ast.parse(path.read_text(encoding="utf-8"))):
            names: list[str] = []
            if isinstance(node, ast.Import):
                names = [alias.name for alias in node.names]
            elif isinstance(node, ast.ImportFrom):
                names = [node.module or ""]
            for name in names:
                assert name.split(".")[0] in allowed, f"{path.name} imports {name}"
                if name.startswith("backend"):
                    assert name.startswith("backend.core"), f"{path.name} imports {name}"
