"""Single-table repository for the API and scheduled ingestor."""

from __future__ import annotations

import os
from datetime import UTC, datetime, timedelta
from decimal import Decimal
from functools import lru_cache

import boto3
from boto3.dynamodb.conditions import Attr, Key
from botocore.config import Config
from botocore.exceptions import BotoCoreError, ClientError

from backend.api import schemas as s
from backend.api.deps import (
    APIError,
    _slugify_ground,
    build_simulation_state,
    get_aws_region,
)
from backend.core import config as core_config
from backend.core.confidence import evaluate_ground
from backend.core.cpcb_bands import pm25_band
from backend.core.freshness import age_minutes, freshness_tier
from backend.core.models import (
    ForecastHour,
    GroundEvaluation,
    ModelReading,
    StationReading,
)
from backend.core.recommendations import compare_grounds as compare_evaluations
from backend.core.windows import rank_practice_slots

POLLUTANTS = ("pm25", "pm10", "no2", "so2", "co", "o3")
ATTRIBUTIONS = {
    "openaq": {
        "providerId": "openaq",
        "displayName": "OpenAQ",
        "attributionText": "OpenAQ and the original station data providers",
        "termsUrl": "https://openaq.org/terms/",
    },
    "open_meteo": {
        "providerId": "open_meteo",
        "displayName": "Open-Meteo / CAMS",
        "attributionText": "Open-Meteo air quality data; Copernicus Atmosphere Monitoring Service",
        "termsUrl": "https://open-meteo.com/en/terms",
    },
}


def utc_now():
    return datetime.now(UTC)


def parse_utc(value):
    dt = value if isinstance(value, datetime) else datetime.fromisoformat(value)
    return dt.replace(tzinfo=UTC) if dt.tzinfo is None else dt.astimezone(UTC)


def iso_utc(value):
    return parse_utc(value).isoformat(timespec="microseconds")


def ttl_epoch(days, base=None):
    return int(((base or utc_now()) + timedelta(days=days)).timestamp())


def to_dynamodb(value):
    """Convert floating point values recursively for boto3's Decimal serializer."""
    if isinstance(value, float):
        return Decimal(str(value))
    if isinstance(value, datetime):
        return iso_utc(value)
    if isinstance(value, dict):
        return {str(k): to_dynamodb(v) for k, v in value.items()}
    if isinstance(value, (list, tuple)):
        return [to_dynamodb(v) for v in value]
    return value


def _live(item, now=None):
    return bool(item) and (
        "ttl" not in item or int(item["ttl"]) > int((now or utc_now()).timestamp())
    )


def _conditional(exc):
    return (
        exc.response.get("Error", {}).get("Code") == "ConditionalCheckFailedException"
    )


def _pollutants(item):
    return {key: item.get(key) for key in POLLUTANTS}


def _merge_observations(rows):
    """Build a read view of immutable records at the same station and timestamp."""
    groups = {}
    for row in sorted(
        rows,
        key=lambda r: ("#LATE#" in r.get("SK", ""), r["ingestedAtUtc"]),
    ):
        key = (row["stationId"], row["provider"], row["observedAtUtc"])
        if key not in groups:
            groups[key] = dict(row)
            continue
        combined = groups[key]
        flags = set(combined.get("anomalyFlags", []))
        added = False
        for pollutant in POLLUTANTS:
            if (
                combined.get(pollutant) is None
                and row.get(pollutant) is not None
                and f"CONFLICTING_{pollutant.upper()}" not in flags
            ):
                combined[pollutant] = row[pollutant]
                added = True
        if added:
            # Time the combined reading was fully available, not measurement time.
            combined["ingestedAtUtc"] = max(
                combined["ingestedAtUtc"], row["ingestedAtUtc"]
            )
    return sorted(groups.values(), key=lambda r: r["observedAtUtc"], reverse=True)


def _version(ground):
    return iso_utc(ground.updatedAtUtc)


class DynamoDBRepository:
    backend_name = "dynamodb"

    def __init__(self, table=None):
        if table is None:
            table_name = os.getenv("DYNAMODB_TABLE", "").strip()
            if not table_name:
                raise APIError(
                    503, "TABLE_NOT_CONFIGURED", "DYNAMODB_TABLE is missing."
                )
            table = boto3.resource(
                "dynamodb",
                region_name=get_aws_region(),
                config=Config(
                    connect_timeout=2, read_timeout=3, retries={"total_max_attempts": 2}
                ),
            ).Table(table_name)
        self.table = table

    def get_item(self, pk, sk):
        item = self.table.get_item(Key={"PK": pk, "SK": sk}).get("Item")
        return item if _live(item) else None

    def query(self, pk, prefix=None, *, bounds=None, descending=False, limit=None):
        """Read only relevant partitions and sort-key ranges, including all required pages."""
        key = Key("PK").eq(pk)
        if bounds:
            key &= Key("SK").between(*bounds)
        elif prefix:
            key &= Key("SK").begins_with(prefix)
        cutoff = int(utc_now().timestamp())
        params = {
            "KeyConditionExpression": key,
            "FilterExpression": Attr("ttl").not_exists() | Attr("ttl").gt(cutoff),
            "ScanIndexForward": not descending,
        }
        result = []
        while True:
            if limit is not None:
                # Over-fetch past un-swept expired TTL rows instead of shrinking Limit to 1.
                params["Limit"] = max(25, limit * 2)
            page = self.table.query(**params)
            result.extend(item for item in page.get("Items", []) if _live(item))
            if limit is not None and len(result) >= limit:
                return result[:limit]
            last_key = page.get("LastEvaluatedKey")
            if not last_key:
                return result
            params["ExclusiveStartKey"] = last_key

    def put_item(self, pk, sk, data, *, immutable=False, expected_version=None):
        params = {"Item": to_dynamodb({**data, "PK": pk, "SK": sk})}
        if immutable:
            params["ConditionExpression"] = Attr("SK").not_exists()
        elif expected_version is not None:
            params["ConditionExpression"] = Attr("updatedAtUtc").eq(expected_version)
        try:
            self.table.put_item(**params)
        except ClientError as exc:
            if _conditional(exc):
                return False
            raise
        return True

    def store_observation(self, row):
        """Insert an immutable observation or a same-time missing-pollutant supplement.

        An existing concentration is never replaced. Repeated messages are skipped.
        """
        pk = f"STATION#{row['stationId']}"
        sk = f"OBS#{row['observedAtUtc']}#{row['provider']}"
        data = {**row, "ttl": ttl_epoch(30, parse_utc(row["observedAtUtc"]))}
        if self.put_item(pk, sk, data, immutable=True):
            return True

        combined = [
            item
            for item in _merge_observations(self.query(pk, sk))
            if item.get("stationId") == row["stationId"]
            and item.get("provider") == row["provider"]
            and item.get("observedAtUtc") == row["observedAtUtc"]
        ]
        if not combined:
            # An eventually consistent read may briefly miss the prior write.
            # Do not invent a supplement; the next scheduled poll can retry.
            return False
        stored = combined[0]
        flags = set(stored.get("anomalyFlags", []))
        missing = {
            name: row[name]
            for name in POLLUTANTS
            if stored.get(name) is None
            and row.get(name) is not None
            and f"CONFLICTING_{name.upper()}" not in flags
        }
        if not missing:
            return False

        # Additional immutable item, one deterministic key for this set of fields.
        # Both the original and supplemental items retain their actual ingestion time.
        supplement = {
            **data,
            **dict.fromkeys(POLLUTANTS),
            **missing,
            "anomalyFlags": [],
        }
        suffix = "-".join(sorted(missing))
        return self.put_item(pk, f"{sk}#LATE#{suffix}", supplement, immutable=True)

    def list_catalog(self, city=None, include_inactive=False):
        grounds = [
            s.GroundItem.model_validate(row)
            for row in self.query("GROUND#LIST", "GROUND#")
        ]
        return sorted(
            (
                g
                for g in grounds
                if (include_inactive or g.active)
                and (not city or g.city.casefold() == city.strip().casefold())
            ),
            key=lambda g: g.name.casefold(),
        )

    def _get_catalog_ground(self, ground_id):
        row = self.get_item("GROUND#LIST", f"GROUND#{ground_id}")
        return s.GroundItem.model_validate(row) if row else None

    def _with_snapshot(self, ground):
        row = self.get_item(f"GROUND#{ground.groundId}", "SNAPSHOT#LATEST")
        if (
            row
            and row.get("groundVersion") == _version(ground)
            and age_minutes(parse_utc(row["generatedAtUtc"]), utc_now()) is not None
            and utc_now() - parse_utc(row["generatedAtUtc"]) <= timedelta(minutes=5)
        ):
            # The full detail endpoints re-evaluate evidence at request time.
            return ground.model_copy(
                update={"latestSnapshot": s.GroundSnapshotSummary.model_validate(row)}
            )
        if not ground.active:
            return ground.model_copy(update={"latestSnapshot": None})
        evaluation = self.evaluate(ground)
        return ground.model_copy(
            update={
                "latestSnapshot": s.GroundSnapshotSummary.model_validate(
                    evaluation.model_dump(mode="json")
                )
            }
        )

    def list_grounds(self, city=None, include_inactive=False):
        return [
            self._with_snapshot(g) for g in self.list_catalog(city, include_inactive)
        ]

    def get_ground(self, ground_id):
        ground = self._get_catalog_ground(ground_id)
        return self._with_snapshot(ground) if ground else None

    def create_ground(self, payload):
        now = utc_now()
        ground_id = payload.groundId or _slugify_ground(payload.name, payload.city)
        ground = s.GroundItem(
            **payload.model_dump(exclude={"groundId"}),
            groundId=ground_id,
            createdAtUtc=now,
            updatedAtUtc=now,
        )
        if not self.put_item(
            "GROUND#LIST", f"GROUND#{ground_id}", ground.model_dump(), immutable=True
        ):
            raise APIError(
                409, "GROUND_ALREADY_EXISTS", f"Ground '{ground_id}' already exists."
            )
        return s.GroundMutationResponse(
            ground=ground,
            nearbyStationsBound=0,
            message="Ground created. Nearby stations will be bound during scheduled ingestion.",
        )

    def update_ground(self, ground_id, payload):
        ground = self._get_catalog_ground(ground_id)
        if ground is None:
            return None
        updated = ground.model_copy(
            update={
                **payload.model_dump(exclude_none=True),
                "updatedAtUtc": utc_now(),
                "latestSnapshot": None,
            }
        )
        if not self.put_item(
            "GROUND#LIST",
            f"GROUND#{ground_id}",
            updated.model_dump(),
            expected_version=_version(ground),
        ):
            raise APIError(409, "GROUND_CONFLICT", "Ground changed; reload and retry.")
        return s.GroundMutationResponse(
            ground=updated,
            nearbyStationsBound=0,
            message="Ground updated. Stations will be refreshed during scheduled ingestion.",
        )

    def soft_delete_ground(self, ground_id):
        result = self.update_ground(ground_id, s.GroundUpdateRequest(active=False))
        return result.ground if result else None

    def health_check(self):
        try:
            runs = self.query("SYSTEM#INGEST", "RUN#", descending=True, limit=1)
            last = runs[0].get("completedAtUtc") if runs else None
            return True, parse_utc(last) if last else None
        except (BotoCoreError, ClientError):
            return False, None

    def station_meta(self, station_id):
        return self.get_item(f"STATION#{station_id}", "META")

    def save_station_meta(self, station_id, data):
        return self.put_item(f"STATION#{station_id}", "META", data)

    def _links(self, ground):
        # Active binding generation avoids stale links after coordinate edits or rediscovery.
        # Checks both generation-scoped keys (new) and legacy NEARBY#{dist}#{sid} keys.
        pk = f"GROUND#{ground.groundId}"
        marker = self.get_item(pk, "BINDINGS#CURRENT")
        if not marker or marker.get("groundVersion") != _version(ground):
            return []
        generation = marker["generation"]
        rows = self.query(pk, f"NEARBY#{generation}#")
        if not rows:
            rows = self.query(pk, "NEARBY#")
        return [
            x
            for x in rows
            if x.get("groundVersion") == _version(ground)
            and x.get("generation") == generation
        ]

    def _latest(self, station_id, now=None):
        pk = f"STATION#{station_id}"
        now = now or utc_now()
        upper_obs = f"OBS#{iso_utc(now + timedelta(minutes=core_config.FUTURE_TOLERANCE_MIN))}#\uffff"
        # Search the whole current-evidence window, not just an arbitrary number
        # of recent rows. A newer PM10-only observation must not hide usable PM2.5.
        rows = self.query(
            pk,
            bounds=(
                f"OBS#{iso_utc(now - timedelta(minutes=core_config.STALE_MAX_MIN))}",
                upper_obs,
            ),
            descending=True,
        )
        current = [
            row
            for row in _merge_observations(rows)
            if age_minutes(parse_utc(row["observedAtUtc"]), now) is not None
        ]
        for field in ("pm25", "pm10"):
            for row in current:
                if row.get(field) is not None:
                    return row

        # Preserve older evidence if no current PM reading exists. Bound upper SK so
        # future-skewed rows cannot fill limit=20 and hide valid older readings.
        historic = [
            row
            for row in _merge_observations(
                self.query(
                    pk,
                    bounds=("OBS#", upper_obs),
                    descending=True,
                    limit=20,
                )
            )
            if age_minutes(parse_utc(row["observedAtUtc"]), now) is not None
        ]
        return next(
            (
                row
                for row in historic
                if row.get("pm25") is not None or row.get("pm10") is not None
            ),
            historic[0] if historic else None,
        )

    def _station_data(self, ground, radius=None, now=None):
        for link in self._links(ground):
            if float(link["distanceKm"]) > min(
                ground.maxRadiusKm, radius or ground.maxRadiusKm
            ):
                continue
            meta = self.station_meta(link["stationId"])
            if meta:
                yield link, meta, self._latest(link["stationId"], now=now)

    def get_ground_stations(self, ground_id, radius_km):
        ground = self._get_catalog_ground(ground_id)
        if ground is None:
            return None
        now = utc_now()
        stations = []
        for link, meta, row in self._station_data(ground, radius_km):
            age = age_minutes(parse_utc(row["observedAtUtc"]) if row else None, now)
            stations.append(
                s.StationInfo(
                    stationId=link["stationId"],
                    name=meta.get("name"),
                    provider=meta["provider"],
                    owner=meta.get("owner"),
                    lat=meta["lat"],
                    lon=meta["lon"],
                    distanceKm=link["distanceKm"],
                    isMonitor=meta.get("isMonitor", False),
                    isMobile=meta.get("isMobile", False),
                    freshnessTier=freshness_tier(age).value,
                    ageMins=age,
                    observedAtUtc=row["observedAtUtc"] if row else None,
                    ingestedAtUtc=row["ingestedAtUtc"] if row else None,
                    latestReadings=s.PollutantReadings(**_pollutants(row))
                    if row
                    else None,
                    sourceAttribution=s.SourceAttribution(**ATTRIBUTIONS["openaq"]),
                )
            )
        return s.GroundStationsResponse(
            groundId=ground_id,
            radiusKm=radius_km,
            stations=stations,
            count=len(stations),
            generatedAtUtc=now,
        )

    def _forecast_row(self, ground, target):
        row = self.get_item(f"GROUND#{ground.groundId}", f"FCST#{iso_utc(target)}")
        if row and row.get("groundVersion") == _version(ground):
            return row
        return None

    def evaluate(self, ground, stale_station_ids=(), age_offset_mins=0, now=None):
        now = now or utc_now()
        stations = []
        for link, meta, row in self._station_data(ground, now=now):
            row = row or {}
            stations.append(
                StationReading(
                    **_pollutants(row),
                    stationId=link["stationId"],
                    stationName=meta.get("name"),
                    provider=meta["provider"],
                    owner=meta.get("owner"),
                    distanceKm=link["distanceKm"],
                    isMonitor=meta.get("isMonitor", False),
                    isMobile=meta.get("isMobile", False),
                    isVerified=meta.get("isVerified", False),
                    observedAtUtc=row.get("observedAtUtc"),
                    ingestedAtUtc=row.get("ingestedAtUtc"),
                )
            )
        current = now.replace(minute=0, second=0, microsecond=0)
        fcst = self._forecast_row(ground, current)
        fallback = None
        if fcst and (fcst.get("pm25") is not None or fcst.get("pm10") is not None):
            fallback = ModelReading(
                **_pollutants(fcst),
                observedAtUtc=fcst["targetHourUtc"],
                ingestedAtUtc=fcst["ingestedAtUtc"],
            )
        # Model valid time is not a station observation or model issue time.
        result = evaluate_ground(
            ground.groundId, stations, now, fallback, stale_station_ids, age_offset_mins
        )
        if result.sourceType.value == "model_fallback":
            result = result.model_copy(
                update={
                    "disclosures": [
                        *result.disclosures,
                        "Displayed model timestamp is the forecast valid hour.",
                    ]
                }
            )
        return result

    def save_snapshot(self, ground, evaluation: GroundEvaluation):
        return self.put_item(
            f"GROUND#{ground.groundId}",
            "SNAPSHOT#LATEST",
            {
                **evaluation.model_dump(mode="json"),
                "groundVersion": _version(ground),
                "generatedAtUtc": iso_utc(utc_now()),
                "ttl": ttl_epoch(30),
            },
        )

    @staticmethod
    def _attributions(evaluation):
        ids = set()
        if evaluation.contributors:
            ids.add("openaq")
        if evaluation.sourceType.value == "model_fallback":
            ids.add("open_meteo")
        return [s.SourceAttribution(**ATTRIBUTIONS[k]) for k in sorted(ids)]

    def get_latest_observation(self, ground_id, stale_station_ids, age_offset_mins):
        ground = self._get_catalog_ground(ground_id)
        if ground is None:
            return None
        result = self.evaluate(ground, stale_station_ids, age_offset_mins)
        return s.LatestObservationResponse.model_validate(
            {
                **result.model_dump(mode="json"),
                "sourceAttributions": self._attributions(result),
                "simulation": build_simulation_state(
                    stale_station_ids, age_offset_mins
                ),
            }
        )

    def get_confidence_detail(self, ground_id, stale_station_ids, age_offset_mins):
        ground = self._get_catalog_ground(ground_id)
        if ground is None:
            return None
        return s.ConfidenceDetailResponse.model_validate(
            {
                **self.evaluate(ground, stale_station_ids, age_offset_mins).model_dump(
                    mode="json"
                ),
                "simulation": build_simulation_state(
                    stale_station_ids, age_offset_mins
                ),
            }
        )

    def get_observation_history(self, ground_id, hours):
        ground = self._get_catalog_ground(ground_id)
        if ground is None:
            return None
        now = utc_now()
        points = []
        for link in self._links(ground):
            rows = self.query(
                f"STATION#{link['stationId']}",
                bounds=(
                    f"OBS#{iso_utc(now - timedelta(hours=hours))}",
                    f"OBS#{iso_utc(now + timedelta(minutes=core_config.FUTURE_TOLERANCE_MIN))}#\uffff",
                ),
            )
            points.extend(
                s.ObservationHistoryPoint.model_validate(r)
                for r in _merge_observations(rows)
            )
        points.sort(key=lambda r: (r.observedAtUtc, r.stationId))
        return s.ObservationHistoryResponse(
            groundId=ground_id,
            hours=hours,
            points=points,
            count=len(points),
            hasRealHistory=bool(points),
            message="Real ingested station observations only."
            if points
            else "No real station history has been ingested for this period.",
            sourceAttributions=[s.SourceAttribution(**ATTRIBUTIONS["openaq"])]
            if points
            else [],
        )

    def get_forecast_windows(self, ground_id, hours, slot_length_hrs):
        ground = self._get_catalog_ground(ground_id)
        if ground is None:
            return None
        now = utc_now()
        rows = self.query(
            f"GROUND#{ground_id}",
            bounds=(
                f"FCST#{iso_utc(now)}",
                f"FCST#{iso_utc(now + timedelta(hours=hours))}",
            ),
        )
        hourly = [
            s.HourlyForecastPoint.model_validate(
                {
                    **row,
                    "indicativeCpcbBand": pm25_band(float(row["pm25"])).model_dump()
                    if row.get("pm25") is not None
                    else None,
                }
            )
            for row in rows
            if row.get("groundVersion") == _version(ground)
        ]
        slots = rank_practice_slots(
            [ForecastHour(targetHourUtc=p.targetHourUtc, pm25=p.pm25) for p in hourly],
            now,
            slot_length_hrs,
        )
        return s.ForecastWindowsResponse(
            groundId=ground_id,
            hours=hours,
            slotLengthHrs=slot_length_hrs,
            sourceType=s.SourceType.MODEL_FORECAST
            if hourly
            else s.SourceType.UNAVAILABLE,
            hourly=hourly,
            rankedSlots=[
                s.PracticeSlot.model_validate(p.model_dump(mode="json")) for p in slots
            ],
            sourceAttribution=s.SourceAttribution(**ATTRIBUTIONS["open_meteo"])
            if hourly
            else None,
        )

    def _comparison(self, ground_ids, stale_station_ids, age_offset_mins):
        now = utc_now()
        evaluations = []
        entries = []
        for ground_id in ground_ids:
            ground = self._get_catalog_ground(ground_id)
            if not ground or not ground.active:
                raise APIError(
                    404, "GROUND_NOT_FOUND", f"Active ground '{ground_id}' not found."
                )
            result = self.evaluate(ground, stale_station_ids, age_offset_mins, now)
            evaluations.append(result)
            entries.append(
                s.CompareGroundEntry.model_validate(
                    {
                        **result.model_dump(mode="json"),
                        "groundName": ground.name,
                        "city": ground.city,
                    }
                )
            )
        return entries, compare_evaluations(evaluations).model_dump(mode="json"), now

    def compare_grounds(self, ground_ids, stale_station_ids, age_offset_mins):
        entries, result, now = self._comparison(
            ground_ids, stale_station_ids, age_offset_mins
        )
        return s.CompareResponse(
            **result,
            grounds=entries,
            generatedAtUtc=now,
            simulation=build_simulation_state(stale_station_ids, age_offset_mins),
        )

    def get_recommendations(
        self,
        ground_ids,
        window_start_utc,
        duration_hrs,
        stale_station_ids,
        age_offset_mins,
    ):
        entries, result, now = self._comparison(
            ground_ids, stale_station_ids, age_offset_mins
        )
        # A coarse forecast supports choosing a time, not a verdict between local grounds.
        # Preserve INSUFFICIENT when there is no reliable evidence at all.
        if (
            window_start_utc is not None
            and result["verdict"] != s.VerdictCode.INSUFFICIENT.value
        ):
            result.update(
                winnerGroundId=None,
                verdict=s.VerdictCode.CAUTION,
                verdictLabel="Caution: additional verification recommended",
                summaryReason="Ground evidence below describes current conditions. "
                "Use each ground's forecast windows for the requested future time.",
            )
        return s.RecommendationResponse(
            **result,
            groundIds=ground_ids,
            groundsEvaluated=entries,
            generatedAtUtc=now,
            windowStartUtc=window_start_utc,
            durationHrs=duration_hrs,
            simulation=build_simulation_state(stale_station_ids, age_offset_mins),
        )

    def get_ingestion_status(self, limit):
        runs = [
            s.IngestionRunRecord.model_validate(r)
            for r in self.query("SYSTEM#INGEST", "RUN#", descending=True, limit=limit)
        ]
        providers = []
        for name, attribution in ATTRIBUTIONS.items():
            row = self.get_item("SYSTEM#SOURCE", f"SRC#{name}") or {}
            providers.append(
                s.ProviderHealthSummary.model_validate({**attribution, **row})
            )
        return s.AdminIngestionStatusResponse(
            runs=runs,
            providers=providers,
            totalRunsReturned=len(runs),
            checkedAtUtc=utc_now(),
        )


@lru_cache(maxsize=1)
def get_dynamodb_repository() -> DynamoDBRepository:
    return DynamoDBRepository()
