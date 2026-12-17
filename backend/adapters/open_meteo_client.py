
import httpx

BASE_URL = "https://air-quality-api.open-meteo.com/v1/air-quality"


class OpenMeteoRateLimitError(RuntimeError):
    """Raised when Open-Meteo returns HTTP 429."""


def get_air_quality_forecast(latitude, longitude):
    params = {
        "latitude": latitude,
        "longitude": longitude,
        "hourly": (
            "pm2_5,pm10,nitrogen_dioxide,"
            "ozone,carbon_monoxide,sulphur_dioxide"
        ),
        "timezone": "UTC",
        "forecast_days": 3,
    }

    response = httpx.get(
        BASE_URL,
        params=params,
        timeout=10.0,
    )

    if response.status_code == 429:
        raise OpenMeteoRateLimitError(
            "Open-Meteo rate limit reached. "
            "Retry in a later ingestion run."
        )

    response.raise_for_status()

    return response.json()


if __name__ == "__main__":
    try:
        data = get_air_quality_forecast(
            13.0827, 80.2707
        )

        hourly = data["hourly"]

        print("Open-Meteo connection successful!")
        print("Data source: Model forecast")
        print("Total forecast hours:", len(hourly["time"]))
        print("Units:", data.get("hourly_units"))

        for i in range(min(5, len(hourly["time"]))):
            print("\n" + "=" * 40)
            print("Time (UTC):", hourly["time"][i])
            print("PM2.5:", hourly["pm2_5"][i])
            print("PM10:", hourly["pm10"][i])
            print("NO2:", hourly["nitrogen_dioxide"][i])
            print("Ozone:", hourly["ozone"][i])
            print("CO:", hourly["carbon_monoxide"][i])
            print("SO2:", hourly["sulphur_dioxide"][i])

    except OpenMeteoRateLimitError as error:
        print("Rate limit:", error)

    except httpx.TimeoutException:
        print("Open-Meteo request timed out")

    except httpx.HTTPError as error:
        print("Open-Meteo connection error:", error)
