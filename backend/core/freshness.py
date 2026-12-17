"""Observation age, freshness tiers and stateless stale simulation."""

from __future__ import annotations

from collections.abc import Collection
from datetime import UTC, datetime

from backend.core import config
from backend.core.models import FreshnessTier


def age_minutes(observed_at: datetime | None, now: datetime) -> float | None:
    """Return age in minutes, or ``None`` if the timestamp is missing or unusable.

    Timestamps up to five minutes ahead count as clock drift (age 0). Anything
    further in the future cannot be trusted and is treated as missing.
    """
    if observed_at is None:
        return None
    if observed_at.tzinfo is None:
        observed_at = observed_at.replace(tzinfo=UTC)
    if now.tzinfo is None:
        now = now.replace(tzinfo=UTC)
    age = (now - observed_at).total_seconds() / 60
    if age < -config.FUTURE_TOLERANCE_MIN:
        return None
    return max(0.0, age)


def freshness_tier(age_min: float | None) -> FreshnessTier:
    """Classify an age. A missing age is ``EXPIRED``."""
    if age_min is None or age_min > config.STALE_MAX_MIN:
        return FreshnessTier.EXPIRED
    if age_min <= config.VERY_FRESH_MAX_MIN:
        return FreshnessTier.VERY_FRESH
    if age_min <= config.FRESH_MAX_MIN:
        return FreshnessTier.FRESH
    if age_min <= config.AGING_MAX_MIN:
        return FreshnessTier.AGING
    return FreshnessTier.STALE


def simulated_offset(
    station_id: str,
    stale_station_ids: Collection[str],
    age_offset_mins: int,
) -> int:
    """Return the minutes to add to a station's age in a simulation.

    With station IDs, only those stations age (four hours if no offset is
    given). Without IDs, the offset applies to every station.
    """
    if stale_station_ids:
        if station_id not in stale_station_ids:
            return 0
        return age_offset_mins or config.DEFAULT_STALE_OFFSET_MIN
    return age_offset_mins


def format_age(age_min: float | None) -> str:
    """Return wording such as ``14 mins ago`` for display."""
    if age_min is None:
        return "Unknown"
    minutes = int(age_min)
    if minutes < 1:
        return "Just now"
    if minutes < 60:
        return f"{minutes} min{'s' if minutes != 1 else ''} ago"
    hours, rest = divmod(minutes, 60)
    if hours < 24:
        text = f"{hours} hr{'s' if hours != 1 else ''}"
        return f"{text} {rest} min ago" if rest else f"{text} ago"
    days = hours // 24
    return f"{days} day{'s' if days != 1 else ''} ago"
