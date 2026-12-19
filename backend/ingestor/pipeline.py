"""Normalize and ingest real OpenAQ observations and Open-Meteo forecasts."""

from __future__ import annotations

import math
from datetime import timedelta

from backend.adapters.dynamodb_repo import (
    POLLUTANTS,
    iso_utc,
    parse_utc,
    utc_now,
)
from backend.adapters.open_meteo_client import get_air_quality_forecast
from backend.adapters.openaq_client import (
    get_latest_measurements,
    get_station_sensors,
)
from backend.core.distance import haversine_km, validate_coordinates
from backend.core.freshness import age_minutes, freshness_tier

FORECAST_MAPPING = {
    "pm2_5": "pm25",
    "pm10": "pm10",
    "nitrogen_dioxide": "no2",
    "sulphur_dioxide": "so2",
    "carbon_monoxide": "co",
    "ozone": "o3",
}

SENSOR_CACHE_HOURS = 24
MAX_STATIONS_PER_GROUND = 4
INACTIVE_AFTER_MINUTES = 24 * 60


def _unit_factor(unit):
    if not isinstance(unit, str):
        return None

    unit = unit.strip().lower().replace("μ", "u").replace("µ", "u").replace("³", "3")

    if unit == "ug/m3":
        return 1

    if unit == "mg/m3":
        return 1000

    # Mixing ratios require additional conversion information.
    return None


def normalize_unit(unit):
    return "ug/m3" if _unit_factor(unit) is not None else None


def valid_value(value):
    return (
        isinstance(value, (int, float))
        and not isinstance(value, bool)
        and math.isfinite(value)
        and value >= 0
    )


def get_freshness(observed_at, now=None):
    try:
        age = age_minutes(
            parse_utc(observed_at),
            now or utc_now(),
        )
    except (ValueError, TypeError, AttributeError):
        age = None

    return (
        round(age, 2) if age is not None else None,
        freshness_tier(age).value,
    )


def _reading(value, unit):
    factor = _unit_factor(unit)

    if factor is None or not valid_value(value):
        return None

    converted = value * factor

    return converted if valid_value(converted) else None


def sensor_map(sensors):
    return {
        str(sensor["id"]): {
            "name": sensor.get("parameter", {}).get("name"),
            "units": sensor.get("parameter", {}).get("units"),
        }
        for sensor in sensors
        if "id" in sensor and isinstance(sensor.get("parameter"), dict)
    }


def station_metadata(station, cached=None):
    coordinates = station.get("coordinates") or {}

    lat = float(coordinates["latitude"])
    lon = float(coordinates["longitude"])

    validate_coordinates(lat, lon)

    owner = station.get("owner")

    name = (
        owner.get("name")
        if isinstance(owner, dict)
        else owner
        if isinstance(owner, str)
        else None
    )

    monitor = station.get("isMonitor") is True

    return {
        "stationId": str(station["id"]),
        "name": station.get("name"),
        "lat": lat,
        "lon": lon,
        "provider": "openaq",
        "owner": name,
        "isMonitor": monitor,
        "isMobile": station.get("isMobile") is True,
        "isVerified": station.get("isVerified") is True or monitor,
        "timezone": station.get("timezone"),
        "sensorMap": (cached or {}).get("sensorMap", {}),
        "sensorMapUpdatedAtUtc": (cached or {}).get("sensorMapUpdatedAtUtc"),
        "updatedAtUtc": iso_utc(utc_now()),
    }


def _cache_current(meta, now):
    stamp = meta.get("sensorMapUpdatedAtUtc")
    if not (meta.get("sensorMap") and stamp):
        return False
    try:
        parsed = parse_utc(stamp)
    except (ValueError, TypeError, AttributeError):
        return False
    return timedelta(0) <= now - parsed < timedelta(hours=SENSOR_CACHE_HOURS)


def cached_station_metadata(
    repo,
    station,
    call=get_station_sensors,
):
    """Reuse cached sensor metadata until it expires."""

    station_id = str(station["id"])

    cached = repo.station_meta(station_id)

    meta = station_metadata(station, cached)

    now = utc_now()
    refreshed = False

    if not _cache_current(meta, now):
        inline = sensor_map(station.get("sensors") or [])
        fetched = inline or sensor_map(call(station["id"]))
        if fetched:
            meta["sensorMap"] = fetched
            meta["sensorMapUpdatedAtUtc"] = iso_utc(now)
            refreshed = True
        elif not meta.get("sensorMap"):
            meta["sensorMap"] = {}
            refreshed = True

    if refreshed or cached is None:
        repo.save_station_meta(station_id, meta)

    return meta


def normalize_station(
    station,
    sensors=None,
    measurements=None,
    now=None,
):
    """Group only measurements with identical observation timestamps."""

    now = now or utc_now()

    meta = station if "stationId" in station else station_metadata(station)

    if sensors is None:
        sensors = meta.get("sensorMap") or sensor_map(
            get_station_sensors(meta["stationId"])
        )

    if measurements is None:
        measurements = get_latest_measurements(meta["stationId"])

    groups = {}

    for measurement in measurements:
        parameter = sensors.get(
            str(measurement.get("sensorsId")),
            {},
        )

        pollutant = parameter.get("name")

        if pollutant not in POLLUTANTS:
            continue

        value = _reading(
            measurement.get("value"),
            parameter.get("units"),
        )

        if value is None:
            continue

        raw_datetime = measurement.get("datetime")
        if not isinstance(raw_datetime, dict):
            continue
        timestamp = raw_datetime.get("utc")

        try:
            observed = parse_utc(timestamp)

        except (ValueError, TypeError, AttributeError):
            continue

        age, tier = get_freshness(observed, now)

        if age is None or observed <= now - timedelta(days=30):
            continue

        key = iso_utc(observed)

        record = groups.setdefault(
            key,
            {
                "stationId": meta["stationId"],
                "stationName": meta.get("name"),
                "provider": "openaq",
                "owner": meta.get("owner"),
                "isMonitor": meta.get("isMonitor", False),
                "isMobile": meta.get("isMobile", False),
                "sourceType": "ground_station",
                "units": "ug/m3",
                "observedAtUtc": key,
                "ingestedAtUtc": iso_utc(now),
                "ageMins": age,
                "freshnessTier": tier,
                "anomalyFlags": [],
                **dict.fromkeys(POLLUTANTS),
            },
        )

        # Flag conflicting readings instead of averaging them.
        if record[pollutant] is not None and record[pollutant] != value:
            record[pollutant] = None

            flag = f"CONFLICTING_{pollutant.upper()}"

            if flag not in record["anomalyFlags"]:
                record["anomalyFlags"].append(flag)

        elif f"CONFLICTING_{pollutant.upper()}" not in record["anomalyFlags"]:
            record[pollutant] = value

    return [
        record
        for record in groups.values()
        if any(record[pollutant] is not None for pollutant in POLLUTANTS)
    ]


def normalize_forecast(
    latitude,
    longitude,
    data=None,
    now=None,
):
    now = now or utc_now()

    if data is None:
        data = get_air_quality_forecast(
            latitude,
            longitude,
        )

    if data.get("utc_offset_seconds") != 0:
        raise ValueError("Expected UTC forecast times.")

    hourly = data["hourly"]
    units = data.get("hourly_units", {})

    first_hour = now.replace(
        minute=0,
        second=0,
        microsecond=0,
    )

    records = []

    for index, target_time in enumerate(hourly["time"]):
        target = parse_utc(target_time)

        if target < first_hour or target >= first_hour + timedelta(hours=49):
            continue

        record = {
            "targetHourUtc": iso_utc(target),
            "ingestedAtUtc": iso_utc(now),
            "provider": "open_meteo",
            "sourceType": "model_forecast",
            "units": "ug/m3",
            "modelName": "CAMS_GLOBAL",
            "modelResKm": 45,
            "modelRunUtc": None,
        }

        for original, normalized in FORECAST_MAPPING.items():
            values = hourly.get(original) or []

            record[normalized] = _reading(
                values[index] if index < len(values) else None,
                units.get(original),
            )

        if any(record[pollutant] is not None for pollutant in POLLUTANTS):
            records.append(record)

    return records


def nearby_candidates(ground, stations):
    """Select nearby active stations and prioritize current data."""

    now = utc_now()

    candidates = []
    seen = set()

    for station in stations:
        try:
            meta = station_metadata(station)

            # Ignore mobile, duplicate and explicitly inactive stations.
            if (
                meta["isMobile"]
                or meta["stationId"] in seen
                or station.get("isActive") is False
                or station.get("active") is False
            ):
                continue

            distance = haversine_km(
                ground.lat,
                ground.lon,
                meta["lat"],
                meta["lon"],
            )

        except (
            AttributeError,
            ValueError,
            KeyError,
            TypeError,
            OverflowError,
        ):
            continue

        # Check the most recent reported measurement timestamp.
        last_report = station.get("datetimeLast")
        age = None

        if isinstance(last_report, dict):
            timestamp = last_report.get("utc")

            if timestamp:
                try:
                    age = age_minutes(
                        parse_utc(timestamp),
                        now,
                    )

                except (
                    ValueError,
                    TypeError,
                    AttributeError,
                ):
                    age = None

        # Exclude stations that have not reported for over 24 hours.
        if age is not None and age > INACTIVE_AFTER_MINUTES:
            continue

        if distance <= ground.maxRadiusKm:
            seen.add(meta["stationId"])

            current = age is not None and freshness_tier(age).value != "EXPIRED"

            candidates.append((not current, distance, station))

    # Prioritize current observations, reference monitors and distance.
    candidates.sort(
        key=lambda item: (
            item[0],
            item[2].get("isMonitor") is not True,
            item[1],
            str(item[2]["id"]),
        )
    )

    return [
        (distance, station)
        for _, distance, station in candidates[:MAX_STATIONS_PER_GROUND]
    ]
