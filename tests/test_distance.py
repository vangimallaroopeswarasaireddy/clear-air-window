"""Haversine distance and coordinate validation."""

from __future__ import annotations

import math

import pytest

from backend.core.distance import EARTH_RADIUS_KM, haversine_km


def test_same_point_is_zero() -> None:
    assert haversine_km(28.6, 77.2, 28.6, 77.2) == 0


def test_one_degree_of_latitude() -> None:
    expected = math.radians(1) * EARTH_RADIUS_KM
    assert haversine_km(28, 77, 29, 77) == pytest.approx(expected)


def test_distance_is_symmetric() -> None:
    there = haversine_km(28.6379, 77.2432, 28.5633, 77.1869)
    back = haversine_km(28.5633, 77.1869, 28.6379, 77.2432)
    assert there == pytest.approx(back)
    assert 9 < there < 11


def test_antipodal_points_are_half_the_circumference() -> None:
    assert haversine_km(0, 0, 0, 180) == pytest.approx(math.pi * EARTH_RADIUS_KM)


@pytest.mark.parametrize(
    ("lat", "lon"),
    [(99, 77), (-91, 77), (28, 181), (28, -181), (math.nan, 77), (28, math.inf)],
)
def test_invalid_coordinates_are_rejected(lat: float, lon: float) -> None:
    with pytest.raises(ValueError):
        haversine_km(lat, lon, 28.6, 77.2)
