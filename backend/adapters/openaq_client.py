import logging
import os
import time
from datetime import UTC, datetime
from functools import lru_cache

import boto3
import httpx

logger = logging.getLogger(__name__)
BASE_URL = "https://api.openaq.org/v3"
_RETRYABLE_STATUSES = {502, 503, 504}


def _get_aws_region() -> str:
    return (
        os.getenv("AWS_REGION", "").strip()
        or os.getenv("APP_AWS_REGION", "").strip()
        or "ap-southeast-2"
    )


class OpenAQRateLimitError(RuntimeError):
    """Raised when OpenAQ returns HTTP 429."""


@lru_cache(maxsize=1)
def get_api_key():
    # Local development override (never override SSM inside Lambda)
    if not os.getenv("AWS_LAMBDA_FUNCTION_NAME", "").strip():
        api_key = os.getenv("OPENAQ_API_KEY", "").strip()
        if api_key:
            return api_key

    # AWS Lambda deployment
    parameter_name = os.getenv(
        "OPENAQ_API_KEY_PARAM",
        "/clear-air/openaq-api-key",
    )

    if not os.getenv("AWS_LAMBDA_FUNCTION_NAME", "").strip():
        raise ValueError("OpenAQ API key is missing")

    ssm = boto3.client(
        "ssm",
        region_name=_get_aws_region(),
    )

    response = ssm.get_parameter(
        Name=parameter_name,
        WithDecryption=True,
    )

    api_key = response["Parameter"]["Value"].strip()

    if not api_key:
        raise ValueError("OpenAQ API key is empty")

    return api_key


def get_headers():
    return {"X-API-Key": get_api_key()}


def _log_rate_limit(headers):
    retry_after = headers.get("retry-after", "")
    remaining = headers.get("x-ratelimit-remaining", "")
    reset = headers.get("x-ratelimit-reset", "")
    logger.warning(
        "OpenAQ 429 rate limited (retry_after=%s, remaining=%s, reset=%s)",
        retry_after or "unknown",
        remaining or "unknown",
        reset or "unknown",
    )


def make_request(endpoint, params=None):
    url = f"{BASE_URL}/{endpoint}"
    headers = get_headers()
    last_exc = None
    for attempt in range(2):
        try:
            response = httpx.get(
                url,
                headers=headers,
                params=params,
                timeout=10.0,
            )
        except (httpx.ConnectError, httpx.ReadTimeout) as exc:
            last_exc = exc
            if attempt == 0:
                time.sleep(0.3)
                continue
            raise
        if response.status_code == 429:
            _log_rate_limit(response.headers)
            raise OpenAQRateLimitError(
                "OpenAQ rate limit reached. "
                "Stop polling and retry in a later ingestion run."
            )
        if response.status_code in _RETRYABLE_STATUSES and attempt == 0:
            time.sleep(0.3)
            continue
        response.raise_for_status()
        payload = response.json()
        if not isinstance(payload, dict):
            raise TypeError("OpenAQ response payload must be a JSON object.")
        results = payload.get("results", [])
        if not isinstance(results, list):
            raise TypeError("OpenAQ response 'results' must be a list.")
        return results
    if last_exc is not None:
        raise last_exc
    raise ValueError("OpenAQ request failed without response.")


def get_nearby_stations(latitude, longitude, radius=25000):
    params = {
        "coordinates": f"{latitude},{longitude}",
        "radius": radius,
        "limit": 100,
    }

    return make_request("locations", params)


def get_latest_measurements(location_id):
    return make_request(
        f"locations/{location_id}/latest"
    )


def get_station_sensors(location_id):
    return make_request(
        f"locations/{location_id}/sensors",
        {"limit": 100},
    )


if __name__ == "__main__":
    try:
        stations = get_nearby_stations(
            13.0827,
            80.2707,
        )

        print("OpenAQ connection successful!")
        print("Total stations found:", len(stations))

        for station in stations:
            print("\n" + "=" * 50)
            print("Station ID:", station["id"])
            print("Station Name:", station["name"])

            measurements = get_latest_measurements(
                station["id"]
            )

            if not measurements:
                print("No measurements available")
                continue

            for measurement in measurements:
                observed_at = measurement["datetime"]["utc"]

                observed_time = datetime.fromisoformat(
                    observed_at
                )

                age_minutes = (
                    datetime.now(UTC) - observed_time
                ).total_seconds() / 60

                if age_minutes < 0:
                    status = "INVALID TIMESTAMP"
                elif age_minutes <= 30:
                    status = "VERY_FRESH"
                elif age_minutes <= 60:
                    status = "FRESH"
                elif age_minutes <= 180:
                    status = "AGING"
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

    except OpenAQRateLimitError as error:
        print("Rate limit:", error)

    except httpx.TimeoutException:
        print("OpenAQ request timed out")

    except httpx.HTTPError as error:
        print("OpenAQ connection error:", error)

    except ValueError as error:
        print("Configuration error:", error)