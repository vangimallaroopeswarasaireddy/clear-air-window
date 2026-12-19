"""Rank practice time slots from the hourly model forecast.

The ~45 km forecast grid can give nearby grounds identical values, so these
slots help choose a time, not a ground.
"""

from __future__ import annotations

from collections.abc import Sequence
from datetime import UTC, datetime, timedelta

from backend.core import config
from backend.core.confidence import VERDICT_LABELS
from backend.core.cpcb_bands import pm25_band
from backend.core.models import ForecastHour, PracticeSlot, VerdictCode

SLOT_NOTE = (
    "Based on the ~45 km CAMS model forecast, not a local station. "
    "Check the latest station readings before you go."
)
_HOUR = timedelta(hours=1)


def _within_practice_hours(start: datetime, length_hrs: int) -> bool:
    local = start + timedelta(minutes=config.LOCAL_UTC_OFFSET_MIN)
    start_hour = local.hour + local.minute / 60
    return (
        start_hour >= config.PRACTICE_EARLIEST_LOCAL_HOUR
        and start_hour + length_hrs <= config.PRACTICE_LATEST_LOCAL_HOUR
    )


def rank_practice_slots(
    hourly: Sequence[ForecastHour],
    now: datetime,
    slot_length_hrs: int = 2,
    max_slots: int = 5,
    practice_hours_only: bool = True,
) -> list[PracticeSlot]:
    """Return non-overlapping future slots, lowest mean PM2.5 first.

    Slots with any missing hour are skipped rather than filled in.
    """
    if slot_length_hrs < 1 or max_slots < 1:
        raise ValueError("slot_length_hrs and max_slots must be at least 1.")
    if now.tzinfo is None:
        now = now.replace(tzinfo=UTC)
    values = {h.targetHourUtc: h.pm25 for h in hourly if h.pm25 is not None}
    candidates: list[tuple[float, float, datetime]] = []
    for start in values:
        if start < now:
            continue
        if practice_hours_only and not _within_practice_hours(start, slot_length_hrs):
            continue
        window = [values.get(start + _HOUR * i) for i in range(slot_length_hrs)]
        if any(value is None for value in window):
            continue
        candidates.append((sum(window) / slot_length_hrs, max(window), start))

    length = _HOUR * slot_length_hrs
    chosen: list[tuple[float, float, datetime]] = []
    for candidate in sorted(candidates):
        if all(abs(candidate[2] - other[2]) >= length for other in chosen):
            chosen.append(candidate)
        if len(chosen) == max_slots:
            break

    # A forecast alone never exceeds LOW confidence, so every slot is CAUTION.
    verdict = VerdictCode.CAUTION
    return [
        PracticeSlot(
            slotStartUtc=start,
            slotEndUtc=start + length,
            durationHrs=slot_length_hrs,
            meanPm25=round(mean, 1),
            maxPm25=round(peak, 1),
            indicativeCpcbBand=pm25_band(round(mean, 1)),
            verdict=verdict,
            verdictLabel=VERDICT_LABELS[verdict],
            rank=rank,
            note=SLOT_NOTE,
        )
        for rank, (mean, peak, start) in enumerate(chosen, start=1)
    ]
