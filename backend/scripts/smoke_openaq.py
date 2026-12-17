from backend.adapters.openaq_client import (
    get_station_sensors,
    get_latest_measurements
)


def main():
    location_id = 5655

    sensors = get_station_sensors(location_id)

    sensor_map = {}

    for sensor in sensors:
        parameter = sensor.get("parameter", {})

        sensor_map[sensor["id"]] = {
            "pollutant": parameter.get("name"),
            "unit": parameter.get("units")
        }

    measurements = get_latest_measurements(location_id)

    print("Sensor mapping successful!")
    print("Station: Velachery, Chennai")

    for measurement in measurements:
        sensor_id = measurement["sensorsId"]
        metadata = sensor_map.get(sensor_id, {})

        print("\n" + "=" * 40)
        print("Sensor ID:", sensor_id)
        print("Pollutant:", metadata.get("pollutant"))
        print("Value:", measurement["value"])
        print("Unit:", metadata.get("unit"))
        print(
            "Observed At:",
            measurement["datetime"]["utc"]
        )


if __name__ == "__main__":
    main()