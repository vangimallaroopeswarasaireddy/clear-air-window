"""Age calculation, freshness tiers, age wording and stale simulation."""

from __future__ import annotations

from datetime import timedelta

import pytest

from backend.core.freshness import (
    age_minutes,
    format_age,
    freshness_tier,
    simulated_offset,
)
from tests.core_builders import NOW


@pytest.mark.parametrize(
    ("age", "tier"),
    [
        (0, "VERY_FRESH"),
        (30, "VERY_FRESH"),
        (30.1, "FRESH"),
        (60, "FRESH"),
        (61, "AGING"),
        (180, "AGING"),
        (181, "STALE"),
        (360, "STALE"),
        (361, "EXPIRED"),
        (None, "EXPIRED"),
    ],
)
def test_tier_boundaries(age: float | None, tier: str) -> None:
    assert freshness_tier(age).value == tier


def test_age_handles_missing_future_and_small_clock_drift() -> None:
    assert age_minutes(NOW - timedelta(minutes=14), NOW) == 14
    assert age_minutes(None, NOW) is None
    assert age_minutes(NOW + timedelta(minutes=3), NOW) == 0
    assert age_minutes(NOW + timedelta(minutes=6), NOW) is None


def test_naive_timestamps_are_read_as_utc() -> None:
    naive = (NOW - timedelta(minutes=20)).replace(tzinfo=None)
    assert age_minutes(naive, NOW) == 20


def test_simulation_targets_only_listed_stations() -> None:
    assert simulated_offset("A", ["A"], 240) == 240
    assert simulated_offset("B", ["A"], 240) == 0
    assert simulated_offset("A", ["A"], 0) == 240
    assert simulated_offset("A", [], 90) == 90
    assert simulated_offset("A", [], 0) == 0


@pytest.mark.parametrize(
    ("age", "text"),
    [
        (None, "Unknown"),
        (0.4, "Just now"),
        (1, "1 min ago"),
        (14, "14 mins ago"),
        (60, "1 hr ago"),
        (255, "4 hrs 15 min ago"),
        (1440, "1 day ago"),
        (3000, "2 days ago"),
    ],
)
def test_age_wording(age: float | None, text: str) -> None:
    assert format_age(age) == text
