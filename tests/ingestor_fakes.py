"""Offline stand-ins for DynamoDB and OpenAQ. All values are synthetic test inputs."""

from __future__ import annotations

from datetime import UTC, datetime, timedelta
from typing import Any

from boto3.dynamodb.conditions import AttributeBase, ConditionBase
from botocore.exceptions import ClientError

_COMPARE = {
    "=": lambda a, b: a == b,
    ">": lambda a, b: a is not None and a > b,
    "<=": lambda a, b: a is not None and a <= b,
    "begins_with": lambda a, b: str(a).startswith(b),
    "BETWEEN": lambda a, low, high: low <= a <= high,
}


def _matches(condition: ConditionBase, item: dict[str, Any]) -> bool:
    """Evaluate the boto3 conditions used by the repository and the ingestor."""
    expression = condition.get_expression()
    operator, values = expression["operator"], expression["values"]
    if operator == "AND":
        return all(_matches(value, item) for value in values)
    if operator == "OR":
        return any(_matches(value, item) for value in values)
    name, *operands = values
    assert isinstance(name, AttributeBase)
    if operator == "attribute_not_exists":
        return name.name not in item
    return _COMPARE[operator](item.get(name.name), *operands)


class FakeTable:
    """In-memory table with the conditional writes and key queries DynamoDB provides."""

    def __init__(self) -> None:
        self.items: dict[tuple[str, str], dict[str, Any]] = {}

    def get_item(self, Key: dict[str, str]) -> dict[str, Any]:
        item = self.items.get((Key["PK"], Key["SK"]))
        return {"Item": dict(item)} if item else {}

    def put_item(
        self, Item: dict[str, Any], ConditionExpression: ConditionBase | None = None
    ) -> None:
        key = (Item["PK"], Item["SK"])
        if ConditionExpression and not _matches(ConditionExpression, self.items.get(key, {})):
            error = {"Error": {"Code": "ConditionalCheckFailedException", "Message": "exists"}}
            raise ClientError(error, "PutItem")
        self.items[key] = dict(Item)

    def query(
        self,
        KeyConditionExpression: ConditionBase,
        FilterExpression: ConditionBase,
        ScanIndexForward: bool = True,
        Limit: int | None = None,
    ) -> dict[str, Any]:
        rows = [dict(i) for i in self.items.values() if _matches(KeyConditionExpression, i)]
        rows.sort(key=lambda item: item["SK"], reverse=not ScanIndexForward)
        return {"Items": [row for row in rows[:Limit] if _matches(FilterExpression, row)]}

    def release_ingestion_lock(self) -> None:
        """Skip the cool-down between two scheduled runs."""
        self.items.pop(("SYSTEM#INGEST", "LOCK#INGESTION"), None)

    def observations(self) -> dict[tuple[str, str], dict[str, Any]]:
        return {key: dict(i) for key, i in self.items.items() if key[1].startswith("OBS#")}


def openaq_location(location_id: int, lat: float, lon: float) -> dict[str, Any]:
    """Return a station in the OpenAQ v3 ``/locations`` shape."""
    sensors = [
        {"id": location_id * 10 + index, "parameter": {"name": name, "units": "µg/m³"}}
        for index, name in enumerate(("pm25", "pm10"))
    ]
    return {
        "id": location_id,
        "name": f"Test Station {location_id}",
        "coordinates": {"latitude": lat, "longitude": lon},
        "isMonitor": True,
        "isMobile": False,
        "owner": {"name": "Test Owner"},
        "datetimeLast": {"utc": datetime.now(UTC).isoformat()},
        "sensors": sensors,
    }


def openaq_latest(
    location_id: int, observed_at: datetime, pm25: float, pm10: float
) -> list[dict[str, Any]]:
    """Return readings in the OpenAQ v3 ``/locations/{id}/latest`` shape."""
    return [
        {
            "sensorsId": location_id * 10 + index,
            "value": value,
            "datetime": {"utc": observed_at.isoformat()},
        }
        for index, value in enumerate((pm25, pm10))
    ]


def open_meteo_forecast(hours: int = 6) -> dict[str, Any]:
    """Return an hourly forecast in the Open-Meteo shape, starting this hour."""
    start = datetime.now(UTC).replace(minute=0, second=0, microsecond=0)
    times = [start + timedelta(hours=hour) for hour in range(hours)]
    return {
        "utc_offset_seconds": 0,
        "hourly_units": {"pm2_5": "μg/m³", "pm10": "μg/m³"},
        "hourly": {
            "time": [time.strftime("%Y-%m-%dT%H:%M") for time in times],
            "pm2_5": [70.0] * hours,
            "pm10": [110.0] * hours,
        },
    }
