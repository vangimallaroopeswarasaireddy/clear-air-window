import json
import math
from datetime import datetime, timezone

from backend.adapters.openaq_client import (
    get_nearby_stations,
    get_station_sensors,
    get_latest_measurements
)

from backend.adapters.open_meteo_client import (
    get_air_quality_forecast
)


POLLUTANTS = {"pm25", "pm10", "no2", "so2", "co", "o3"}

FORECAST_MAPPING = {
    "pm2_5": "pm25",
    "pm10": "pm10",
    "nitrogen_dioxide": "no2",
    "sulphur_dioxide": "so2",
    "carbon_monoxide": "co",
    "ozone": "o3"
}


def utc_now():
    return datetime.now(timezone.utc)


def normalize_unit(unit):
    if not unit:
        return None

    unit = unit.replace("μ", "µ")

    if unit in {"µg/m³", "ug/m3"}:
        return "µg/m³"

    return None


def valid_value(value):
    return (
        isinstance(value, (int, float))
        and not isinstance(value, bool)
        and math.isfinite(value)
        and value >= 0
    )


def get_freshness(observed_at):
    observed_time = datetime.fromisoformat(
        observed_at.replace("Z", "+00:00")
    )

    age = (
        utc_now() - observed_time
    ).total_seconds() / 60

    if age < 0:
        status = "INVALID"
    elif age <= 60:
        status = "FRESH"
    elif age <= 360:
        status = "STALE"
    else:
        status = "EXPIRED"

    return round(age, 2), status


def normalize_station(station):
    location_id = station["id"]

    sensors = get_station_sensors(location_id)
    measurements = get_latest_measurements(location_id)

    sensor_map = {
        sensor["id"]: sensor.get("parameter", {})
        for sensor in sensors
    }

    records = []

    for measurement in measurements:
        sensor_id = measurement["sensorsId"]
        parameter = sensor_map.get(sensor_id, {})

        pollutant = parameter.get("name")
        unit = normalize_unit(parameter.get("units"))
        value = measurement.get("value")

        if pollutant not in POLLUTANTS:
            continue

        if unit is None or not valid_value(value):
            continue

        observed_at = measurement.get(
            "datetime", {}
        ).get("utc")

        if not observed_at:
            continue

        age, freshness = get_freshness(observed_at)

        coordinates = station.get("coordinates") or {}

        record = {
            "stationId": str(location_id),
            "stationName": station.get("name"),
            "sensorId": sensor_id,
            "latitude": coordinates.get("latitude"),
            "longitude": coordinates.get("longitude"),
            "pollutant": pollutant,
            "value": value,
            "unit": unit,
            "observedAtUtc": observed_at,
            "ingestedAtUtc": utc_now().isoformat(),
            "ageMinutes": age,
            "freshness": freshness,
            "source": "openaq",
            "sourceType": "station_observation"
        }

        records.append(record)

    return records


def normalize_forecast(latitude, longitude):
    data = get_air_quality_forecast(
        latitude, longitude
    )

    hourly = data["hourly"]
    units = data.get("hourly_units", {})
    records = []

    for index, target_time in enumerate(hourly["time"]):
        target = datetime.fromisoformat(target_time)

        if target.tzinfo is None:
            target = target.replace(tzinfo=timezone.utc)

        if target < utc_now():
            continue

        record = {
            "latitude": latitude,
            "longitude": longitude,
            "targetHourUtc": target.isoformat(),
            "ingestedAtUtc": utc_now().isoformat(),
            "source": "open_meteo",
            "sourceType": "model_forecast",
            "unit": "µg/m³"
        }

        for original, normalized in FORECAST_MAPPING.items():
            values = hourly.get(original, [])
            value = values[index] if index < len(values) else None

            if (
                valid_value(value)
                and normalize_unit(units.get(original))
            ):
                record[normalized] = value
            else:
                record[normalized] = None

        records.append(record)

    return records


if __name__ == "__main__":
    latitude = 13.0827
    longitude = 80.2707

    stations = get_nearby_stations(
        latitude, longitude
    )

    observations = []

    for station in stations:
        records = normalize_station(station)
        observations.extend(records)

        print(
            station["name"],
            "-",
            len(records),
            "normalized observations"
        )

    forecasts = normalize_forecast(
        latitude, longitude
    )

    print("\nData normalization successful!")
    print("Total observations:", len(observations))
    print("Future forecast hours:", len(forecasts))

    for status in ["FRESH", "STALE", "EXPIRED", "INVALID"]:
        count = sum(
            record["freshness"] == status
            for record in observations
        )

        print(status, ":", count)

    if observations:
        print("\nSample normalized observation:")
        print(json.dumps(
            observations[0],
            indent=4,
            ensure_ascii=False
        ))

    if forecasts:
        print("\nSample normalized forecast:")
        print(json.dumps(
            forecasts[0],
            indent=4,
            ensure_ascii=False
        ))