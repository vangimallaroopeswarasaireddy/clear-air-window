"""Indicative India CPCB band lookup for PM2.5 (never the US EPA scale)."""

from __future__ import annotations

import math

from backend.core.models import IndicativeBand

# (upper PM2.5 bound in ug/m3 inclusive, band, AQI range)
_PM25_BANDS = (
    (30, "Good", "0-50"),
    (60, "Satisfactory", "51-100"),
    (90, "Moderate", "101-200"),
    (120, "Poor", "201-300"),
    (250, "Very Poor", "301-400"),
)
_SEVERE = IndicativeBand(band="Severe", aqiRange="401-500")
_UNAVAILABLE = IndicativeBand(band="Unavailable", aqiRange="N/A")
_ELEVATED = frozenset({"Poor", "Very Poor", "Severe"})


def pm25_band(pm25: float | None) -> IndicativeBand:
    """Return the indicative band after rounding to a whole ug/m3."""
    if pm25 is None:
        return _UNAVAILABLE
    if not math.isfinite(pm25) or pm25 < 0:
        raise ValueError("PM2.5 must be a finite, non-negative number.")
    rounded = math.floor(pm25 + 0.5)
    for upper, band, aqi_range in _PM25_BANDS:
        if rounded <= upper:
            return IndicativeBand(band=band, aqiRange=aqi_range)
    return _SEVERE


def is_elevated(band: IndicativeBand) -> bool:
    """True when the band is Poor, Very Poor or Severe (PM2.5 >= 91)."""
    return band.band in _ELEVATED
