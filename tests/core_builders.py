"""Shared builders for scoring tests. All values are synthetic test inputs."""

from __future__ import annotations

from datetime import UTC, datetime, timedelta

from backend.core.models import ModelReading, StationReading

NOW = datetime(2026, 12, 18, 6, 0, tzinfo=UTC)
GASES = {"no2": 20.0, "so2": 8.0, "co": 900.0, "o3": 30.0}


def station(
    distance_km: float,
    age_min: float | None,
    pm25: float | None = 50.0,
    pm10: float | None = 90.0,
    station_id: str = "TEST-1",
    is_monitor: bool = True,
    **extra: object,
) -> StationReading:
    observed = None if age_min is None else NOW - timedelta(minutes=age_min)
    return StationReading(
        stationId=station_id,
        distanceKm=distance_km,
        isMonitor=is_monitor,
        pm25=pm25,
        pm10=pm10,
        observedAtUtc=observed,
        ingestedAtUtc=NOW,
        **extra,
    )


def model_value(age_min: float = 120, pm25: float | None = 70.0) -> ModelReading:
    return ModelReading(
        pm25=pm25,
        pm10=110.0,
        observedAtUtc=NOW - timedelta(minutes=age_min),
        ingestedAtUtc=NOW,
        **GASES,
    )
