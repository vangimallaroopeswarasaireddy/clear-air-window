"""Great-circle distance between coordinates."""

from __future__ import annotations

import math

EARTH_RADIUS_KM = 6371.0088


def validate_coordinates(lat: float, lon: float) -> None:
    """Raise ``ValueError`` for non-finite or out-of-range coordinates."""
    if not (math.isfinite(lat) and math.isfinite(lon)):
        raise ValueError("Coordinates must be finite numbers.")
    if not -90.0 <= lat <= 90.0:
        raise ValueError(f"Latitude {lat} is outside -90..90.")
    if not -180.0 <= lon <= 180.0:
        raise ValueError(f"Longitude {lon} is outside -180..180.")


def haversine_km(lat1: float, lon1: float, lat2: float, lon2: float) -> float:
    """Return the great-circle distance in kilometres."""
    validate_coordinates(lat1, lon1)
    validate_coordinates(lat2, lon2)
    phi1, phi2 = math.radians(lat1), math.radians(lat2)
    half_dphi = (phi2 - phi1) / 2
    half_dlam = math.radians(lon2 - lon1) / 2
    a = math.sin(half_dphi) ** 2 + math.cos(phi1) * math.cos(phi2) * math.sin(half_dlam) ** 2
    return 2 * EARTH_RADIUS_KM * math.asin(min(1.0, math.sqrt(a)))
