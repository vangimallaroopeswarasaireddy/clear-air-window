"""Winner selection, caution rules and forecast practice slots."""

from __future__ import annotations

from datetime import UTC, datetime, timedelta

import pytest

from backend.core.confidence import evaluate_ground
from backend.core.models import ForecastHour, GroundEvaluation
from backend.core.recommendations import compare_grounds
from backend.core.windows import rank_practice_slots
from tests.core_builders import NOW, model_value, station


def ground(name: str, km: float, age: float | None, pm25: float | None) -> GroundEvaluation:
    return evaluate_ground(name, [station(km, age, pm25=pm25, station_id=name)], NOW)


def test_clearly_lower_pm25_with_good_evidence_wins() -> None:
    result = compare_grounds([ground("a", 1, 15, 45), ground("b", 1, 15, 80)])
    assert (result.winnerGroundId, result.verdict.value) == ("a", "MORE_FAVOURABLE")
    assert result.verdictLabel == "More favourable based on available evidence"


def test_order_of_grounds_does_not_matter() -> None:
    a, b = ground("a", 1, 15, 45), ground("b", 1, 15, 80)
    assert compare_grounds([a, b]).winnerGroundId == compare_grounds([b, a]).winnerGroundId


def test_similar_pm25_is_decided_by_better_evidence() -> None:
    result = compare_grounds([ground("near", 1, 15, 52), ground("far", 12, 150, 50)])
    assert (result.winnerGroundId, result.verdict.value) == ("near", "MORE_FAVOURABLE")


def test_similar_pm25_and_similar_evidence_has_no_winner() -> None:
    result = compare_grounds([ground("a", 1, 15, 50), ground("b", 1, 15, 52)])
    assert (result.winnerGroundId, result.verdict.value) == (None, "CAUTION")


def test_stale_cleaner_reading_does_not_win() -> None:
    result = compare_grounds([ground("fresh", 1, 15, 80), ground("stale", 12, 240, 45)])
    assert (result.winnerGroundId, result.verdict.value) == (None, "CAUTION")
    assert "much weaker" in result.summaryReason


def test_better_ground_is_named_with_caution_when_air_is_poor() -> None:
    result = compare_grounds([ground("a", 1, 15, 130), ground("b", 1, 15, 220)])
    assert (result.winnerGroundId, result.verdict.value) == ("a", "CAUTION")
    assert "Very Poor" in result.summaryReason


def test_disagreeing_stations_add_caution() -> None:
    pair = [station(1, 15, pm25=20, station_id="1"), station(1, 15, pm25=80, station_id="2")]
    result = compare_grounds([evaluate_ground("a", pair, NOW), ground("b", 1, 15, 85)])
    assert (result.winnerGroundId, result.verdict.value) == ("a", "CAUTION")


def test_one_ground_without_data_prevents_a_winner() -> None:
    result = compare_grounds([ground("a", 1, 15, 45), evaluate_ground("b", [], NOW)])
    assert (result.winnerGroundId, result.verdict.value) == (None, "CAUTION")
    assert "b" in result.summaryReason


def test_all_grounds_without_data_is_insufficient() -> None:
    result = compare_grounds([evaluate_ground("a", [], NOW), evaluate_ground("b", [], NOW)])
    assert (result.winnerGroundId, result.verdict.value) == (None, "INSUFFICIENT")


def test_model_only_grounds_never_win() -> None:
    a = evaluate_ground("a", [], NOW, fallback=model_value(pm25=40))
    b = evaluate_ground("b", [], NOW, fallback=model_value(pm25=80))
    result = compare_grounds([a, b])
    assert (result.winnerGroundId, result.verdict.value) == (None, "CAUTION")


def test_four_grounds_pick_the_best_supported_cleanest() -> None:
    grounds = [ground(n, 1, 15, pm) for n, pm in [("a", 90), ("b", 40), ("c", 70), ("d", 60)]]
    result = compare_grounds(grounds)
    assert (result.winnerGroundId, result.verdict.value) == ("b", "MORE_FAVOURABLE")


def test_single_ground_is_never_more_favourable() -> None:
    good = ground("a", 1, 15, 40)
    assert good.verdict.value == "MORE_FAVOURABLE"

    result = compare_grounds([good])
    assert (result.winnerGroundId, result.verdict.value) == (None, "CAUTION")
    assert result.verdictLabel == "Caution: additional verification recommended"
    assert result.summaryReason == "Only a was selected, so there is nothing to compare it with."
    assert good.verdict.value == "MORE_FAVOURABLE"


@pytest.mark.parametrize(
    ("evaluation", "verdict"),
    [
        (ground("poor", 1, 15, 130), "CAUTION"),
        (ground("stale", 12, 240, 45), "CAUTION"),
        (evaluate_ground("model", [], NOW, fallback=model_value(pm25=40)), "CAUTION"),
        (evaluate_ground("pm10", [station(1, 15, pm25=None)], NOW), "CAUTION"),
        (evaluate_ground("empty", [], NOW), "INSUFFICIENT"),
        (ground("expired", 1, 10080, 40), "INSUFFICIENT"),
    ],
)
def test_single_ground_with_weak_or_missing_data(
    evaluation: GroundEvaluation, verdict: str
) -> None:
    result = compare_grounds([evaluation])
    assert (result.winnerGroundId, result.verdict.value) == (None, verdict)


def test_four_hour_simulation_removes_the_winner_without_changing_inputs() -> None:
    a, b = station(1, 15, pm25=45, station_id="A"), station(1, 15, pm25=80, station_id="B")
    before = a.model_copy(deep=True)
    other = evaluate_ground("b", [b], NOW)
    assert compare_grounds([evaluate_ground("a", [a], NOW), other]).winnerGroundId == "a"

    stale = evaluate_ground("a", [a], NOW, stale_station_ids=["A"], age_offset_mins=240)
    result = compare_grounds([stale, other])
    assert (stale.confidenceScore, stale.confidenceBand.value) == (70, "MEDIUM")
    assert (result.winnerGroundId, result.verdict.value) == (None, "CAUTION")
    assert stale.contributors[0].simulatedStale
    assert stale.observedAtUtc == a.observedAtUtc
    assert a == before


def test_offline_simulation_expires_the_station() -> None:
    reading = station(1, 15, station_id="A")
    offline = evaluate_ground("a", [reading], NOW, stale_station_ids=["A"], age_offset_mins=10080)
    assert offline.confidenceScore == 35
    assert offline.estimatedPm25 is None
    assert offline.verdict.value == "INSUFFICIENT"


def test_wording_never_claims_safety() -> None:
    results = [
        compare_grounds([ground("a", 1, 15, 10), ground("b", 1, 15, 80)]),
        compare_grounds([ground("a", 1, 15, 130), ground("b", 1, 15, 220)]),
        compare_grounds([evaluate_ground("a", [], NOW)]),
    ]
    for result in results:
        text = f"{result.verdictLabel} {result.summaryReason}".lower()
        assert "safe" not in text
        assert "healthy" not in text


def test_comparing_nothing_is_an_error() -> None:
    with pytest.raises(ValueError):
        compare_grounds([])


# --- Practice windows ---

START = datetime(2026, 12, 18, 18, 30, tzinfo=UTC)  # midnight IST


def forecast(values: list[float | None]) -> list[ForecastHour]:
    return [
        ForecastHour(targetHourUtc=START + timedelta(hours=i), pm25=value)
        for i, value in enumerate(values)
    ]


def test_slots_are_ranked_by_mean_and_do_not_overlap() -> None:
    values: list[float | None] = [200.0] * 24
    values[15:17] = [60.0, 70.0]
    values[10:12] = [90.0, 80.0]
    slots = rank_practice_slots(forecast(values), NOW, max_slots=2)
    assert [s.meanPm25 for s in slots] == [65, 85]
    assert [s.rank for s in slots] == [1, 2]
    assert slots[0].slotStartUtc == START + timedelta(hours=15)
    assert slots[0].maxPm25 == 70
    assert slots[0].verdict.value == "CAUTION"
    assert slots[0].sourceType.value == "model_forecast"


def test_slots_stay_between_5am_and_9pm_ist() -> None:
    values: list[float | None] = [100.0] * 24
    values[2:4] = [5.0, 5.0]
    hours = {
        (s.slotStartUtc + timedelta(minutes=330)).hour
        for s in rank_practice_slots(forecast(values), NOW, max_slots=20)
    }
    assert min(hours) >= 5
    assert max(hours) <= 19
    any_time = rank_practice_slots(forecast(values), NOW, practice_hours_only=False)
    assert any_time[0].slotStartUtc == START + timedelta(hours=2)


def test_missing_and_past_hours_are_never_used() -> None:
    values: list[float | None] = [None] * 24
    values[10], values[12] = 50.0, 50.0
    assert rank_practice_slots(forecast(values), NOW) == []
    full = forecast([50.0] * 24)
    assert rank_practice_slots(full, START + timedelta(days=2)) == []
    with pytest.raises(ValueError):
        rank_practice_slots(full, NOW, slot_length_hrs=0)
