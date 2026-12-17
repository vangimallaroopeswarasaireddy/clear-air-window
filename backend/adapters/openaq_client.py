import os
import requests
from dotenv import load_dotenv

load_dotenv()

BASE_URL = "https://api.openaq.org/v3"
API_KEY = os.getenv("OPENAQ_API_KEY")


def get_headers():
    if not API_KEY:
        raise ValueError("OpenAQ API key is missing")

    return {"X-API-Key": API_KEY}


def get_nearby_stations(latitude, longitude, radius=25000):
    params = {
        "coordinates": f"{latitude},{longitude}",
        "radius": radius,
        "limit": 100
    }

    response = requests.get(
        f"{BASE_URL}/locations",
        headers=get_headers(),
        params=params,
        timeout=30
    )

    response.raise_for_status()
    return response.json().get("results", [])


def get_latest_measurements(location_id):
    response = requests.get(
        f"{BASE_URL}/locations/{location_id}/latest",
        headers=get_headers(),
        timeout=30
    )

    response.raise_for_status()
    return response.json().get("results", [])
def get_station_sensors(location_id):
    response = requests.get(
        f"{BASE_URL}/locations/{location_id}/sensors",
        headers=get_headers(),
        params={"limit": 100},
        timeout=30
    )

    response.raise_for_status()
    return response.json().get("results", [])


if __name__ == "__main__":
    from datetime import datetime, timezone

    stations = get_nearby_stations(13.0827, 80.2707)

    print("OpenAQ connection successful!")
    print("Total stations found:", len(stations))

    for station in stations:
        print("\n" + "=" * 50)
        print("Station ID:", station["id"])
        print("Station Name:", station["name"])

        try:
            measurements = get_latest_measurements(
                station["id"]
            )

            if not measurements:
                print("No measurements available")
                continue

            for measurement in measurements:
                observed_at = measurement["datetime"]["utc"]

                observed_time = datetime.fromisoformat(
                    observed_at.replace("Z", "+00:00")
                )

                age_minutes = (
                    datetime.now(timezone.utc) - observed_time
                ).total_seconds() / 60

                if age_minutes < 0:
                    status = "INVALID TIMESTAMP"
                elif age_minutes <= 60:
                    status = "FRESH"
                elif age_minutes <= 360:
                    status = "STALE"
                else:
                    status = "EXPIRED"

                print("Sensor ID:", measurement["sensorsId"])
                print("Value:", measurement["value"])
                print("Observed At:", observed_at)
                print("Age (minutes):", round(age_minutes, 2))
                print("Status:", status)
                print("-" * 30)

        except requests.RequestException as error:
            print("Error:", error)