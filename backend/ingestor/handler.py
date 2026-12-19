"""EventBridge Lambda handler: bounded ingestion with per-provider run logs."""

from __future__ import annotations

import logging
import time
from uuid import uuid4

import httpx
from boto3.dynamodb.conditions import Attr
from botocore.exceptions import BotoCoreError, ClientError

from backend.adapters.dynamodb_repo import (
    ATTRIBUTIONS,
    get_dynamodb_repository,
    iso_utc,
    ttl_epoch,
    utc_now,
)
from backend.adapters.open_meteo_client import (
    OpenMeteoRateLimitError,
    get_air_quality_forecast,
)
from backend.adapters.openaq_client import (
    OpenAQRateLimitError,
    get_latest_measurements,
    get_nearby_stations,
    get_station_sensors,
)
from backend.ingestor.pipeline import (
    cached_station_metadata,
    nearby_candidates,
    normalize_forecast,
    normalize_station,
    sensor_map,
    station_metadata,
)

logger = logging.getLogger(__name__)
MAX_OPENAQ_CALLS = 12


class BudgetExhausted(RuntimeError):
    """Avoid beginning another potentially slow request near Lambda timeout."""


def _stats(provider, started):
    return {
        "runId": uuid4().hex,
        "provider": provider,
        "status": "ok",
        "startedAtUtc": iso_utc(started),
        "completedAtUtc": None,
        "stationsPolled": 0,
        "recordsWritten": 0,
        "duplicatesSkipped": 0,
        "httpErrors": 0,
        "durationMs": 0,
        "errorSummary": None,
    }


def _error(stats, exc, *, http=False):
    if http:
        stats["httpErrors"] += 1
    stats["status"] = (
        "partial" if stats["recordsWritten"] or stats["stationsPolled"] else "failed"
    )
    # Avoid logging provider URLs, API keys, response bodies or credentials.
    stats["errorSummary"] = type(exc).__name__
    logger.warning("%s ingestion incomplete: %s", stats["provider"], type(exc).__name__)


def _lease(repo, now):
    """At most one invocation per minute; no AWS-side resource changes."""
    epoch = int(now.timestamp())
    try:
        repo.table.put_item(
            Item={
                "PK": "SYSTEM#INGEST",
                "SK": "LOCK#INGESTION",
                "leaseUntil": epoch + 50,
                "ttl": epoch + 86400,
            },
            ConditionExpression=Attr("leaseUntil").not_exists()
            | Attr("leaseUntil").lte(epoch),
        )
    except ClientError as exc:
        if exc.response["Error"]["Code"] == "ConditionalCheckFailedException":
            return False
        raise
    return True


def _finish(repo, stats, started):
    completed = utc_now()
    stats["completedAtUtc"] = iso_utc(completed)
    stats["durationMs"] = max(0, int((completed - started).total_seconds() * 1000))
    repo.put_item(
        "SYSTEM#INGEST",
        f"RUN#{stats['startedAtUtc']}#{stats['runId']}",
        {
            **stats,
            "ttl": ttl_epoch(14, completed),
        },
    )
    pk, sk = "SYSTEM#SOURCE", f"SRC#{stats['provider']}"
    old = repo.get_item(pk, sk) or {}
    repo.put_item(
        pk,
        sk,
        {
            **ATTRIBUTIONS[stats["provider"]],
            "lastOkUtc": iso_utc(completed)
            if stats["status"] == "ok"
            else old.get("lastOkUtc"),
            "lastErrorUtc": iso_utc(completed)
            if stats["status"] != "ok"
            else old.get("lastErrorUtc"),
        },
    )


def handler(event, context):
    """Invoked by EventBridge; rotates through active grounds to fit the 60s budget."""
    del event
    started = utc_now()
    deadline = time.monotonic() + 60
    if context is not None and hasattr(context, "get_remaining_time_in_millis"):
        deadline = time.monotonic() + context.get_remaining_time_in_millis() / 1000
    repo = get_dynamodb_repository()
    if not _lease(repo, started):
        return {
            "status": "skipped",
            "reason": "Ingestion already running or cooling down",
        }

    grounds = sorted(repo.list_catalog(), key=lambda ground: ground.groundId)
    if not grounds:
        return {"status": "skipped", "reason": "No active grounds; seed grounds first"}

    state = repo.get_item("SYSTEM#INGEST", "CURSOR#GROUND") or {}
    last = state.get("lastGroundId", "")
    ground = next((g for g in grounds if g.groundId > last), grounds[0])
    # Advance even on partial failure so one difficult ground cannot starve all others.
    repo.put_item("SYSTEM#INGEST", "CURSOR#GROUND", {"lastGroundId": ground.groundId})
    pk = f"GROUND#{ground.groundId}"
    version = iso_utc(ground.updatedAtUtc)
    aq = _stats("openaq", started)
    meteo = _stats("open_meteo", started)
    calls = 0

    def ensure_time(seconds=10):
        if time.monotonic() + seconds >= deadline:
            raise BudgetExhausted("Ingestion time budget exhausted")

    def openaq_call(function, *args):
        nonlocal calls
        ensure_time(17)
        if calls >= MAX_OPENAQ_CALLS:
            raise BudgetExhausted("OpenAQ request budget exhausted")
        calls += 1
        return function(*args)

    # Poll forecast first, retaining current hour for explicitly labelled fallback.
    try:
        ensure_time(20)
        data = get_air_quality_forecast(ground.lat, ground.lon)
        for row in normalize_forecast(ground.lat, ground.lon, data=data):
            ensure_time(12)
            repo.put_item(
                pk,
                f"FCST#{row['targetHourUtc']}",
                {
                    **row,
                    "groundVersion": version,
                    "ttl": ttl_epoch(3, started),
                },
            )
            meteo["recordsWritten"] += 1
        if not meteo["recordsWritten"]:
            raise ValueError("No valid model data")
    except (
        BudgetExhausted,
        BotoCoreError,
        ClientError,
        httpx.HTTPError,
        OpenMeteoRateLimitError,
        AttributeError,
        ValueError,
        KeyError,
        TypeError,
    ) as exc:
        _error(
            meteo,
            exc,
            http=isinstance(exc, (httpx.HTTPError, OpenMeteoRateLimitError)),
        )

    try:
        stations = openaq_call(
            get_nearby_stations,
            ground.lat,
            ground.lon,
            min(25000, int(ground.maxRadiusKm * 1000)),
        )
        generation = uuid4().hex
        candidates = nearby_candidates(ground, stations)
        # Publish real discovered station metadata and generation-scoped bindings
        # before flipping BINDINGS#CURRENT so partial runs never wipe active links.
        for distance, station in candidates:
            ensure_time(17)
            sid = str(station["id"])
            meta = station_metadata(station, repo.station_meta(sid))
            repo.save_station_meta(sid, meta)
            repo.put_item(
                pk,
                f"NEARBY#{generation}#{distance:06.2f}#{sid}",
                {
                    "stationId": sid,
                    "distanceKm": distance,
                    "isMonitor": meta["isMonitor"],
                    "groundVersion": version,
                    "generation": generation,
                    "lastUpdatedUtc": iso_utc(utc_now()),
                    "ttl": ttl_epoch(2),
                },
            )
        repo.put_item(
            pk,
            "BINDINGS#CURRENT",
            {
                "groundVersion": version,
                "generation": generation,
                "ttl": ttl_epoch(2),
            },
        )
        for _, station in candidates:
            ensure_time(17)
            sid = str(station["id"])
            try:
                meta = cached_station_metadata(
                    repo,
                    station,
                    call=lambda location_id: openaq_call(
                        get_station_sensors, location_id
                    ),
                )
                live = openaq_call(get_latest_measurements, station["id"])
                if not isinstance(live, list):
                    raise TypeError("OpenAQ measurements payload must be a list.")
                aq["stationsPolled"] += 1
                if any(
                    isinstance(m, dict)
                    and str(m.get("sensorsId")) not in meta["sensorMap"]
                    for m in live
                ):
                    refreshed_map = sensor_map(
                        openaq_call(get_station_sensors, station["id"])
                    )
                    if refreshed_map:
                        meta["sensorMap"] = refreshed_map
                        meta["sensorMapUpdatedAtUtc"] = iso_utc(utc_now())
                        repo.save_station_meta(sid, meta)
                for row in normalize_station(meta, meta["sensorMap"], live):
                    ensure_time(12)
                    inserted = repo.store_observation(row)
                    aq["recordsWritten" if inserted else "duplicatesSkipped"] += 1
            except (OpenAQRateLimitError, BudgetExhausted):
                raise
            except (
                BotoCoreError,
                ClientError,
                httpx.HTTPError,
                AttributeError,
                ValueError,
                KeyError,
                TypeError,
            ) as exc:
                _error(aq, exc, http=isinstance(exc, httpx.HTTPError))
    except OpenAQRateLimitError as exc:
        _error(aq, exc, http=True)
    except (
        BudgetExhausted,
        BotoCoreError,
        ClientError,
        httpx.HTTPError,
        AttributeError,
        ValueError,
        KeyError,
        TypeError,
    ) as exc:
        _error(
            aq,
            exc,
            http=isinstance(exc, httpx.HTTPError),
        )

    try:
        ensure_time(12)
        repo.save_snapshot(ground, repo.evaluate(ground))
    except (
        BudgetExhausted,
        BotoCoreError,
        ClientError,
        AttributeError,
        ValueError,
        KeyError,
        TypeError,
    ) as exc:
        logger.warning("Snapshot not refreshed: %s", type(exc).__name__)

    for stats in (aq, meteo):
        _finish(repo, stats, started)
    status = "ok" if aq["status"] == meteo["status"] == "ok" else "partial"
    if aq["status"] == meteo["status"] == "failed":
        status = "failed"
    return {
        "status": status,
        "groundId": ground.groundId,
        "openAqRequests": calls,
        "providers": [aq, meteo],
    }
