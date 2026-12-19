"""Dependency injection, SSM secret loading, admin auth, and repository protocol."""

from __future__ import annotations

import hmac
import logging
import os
import re
from datetime import UTC, datetime
from functools import lru_cache
from threading import RLock
from typing import Protocol

import boto3
from botocore.exceptions import BotoCoreError, ClientError
from fastapi import Security
from fastapi.security import APIKeyHeader

from backend.api.schemas import (
    MODEL_GRID_NOTICE,
    AdminIngestionStatusResponse,
    CompareGroundEntry,
    CompareResponse,
    ConfidenceBand,
    ConfidenceBreakdown,
    ConfidenceDetailResponse,
    ForecastWindowsResponse,
    FreshnessTier,
    GroundCreateRequest,
    GroundItem,
    GroundMutationResponse,
    GroundStationsResponse,
    GroundUpdateRequest,
    IndicativeCpcbBand,
    LatestObservationResponse,
    ObservationHistoryResponse,
    PollutantReadings,
    RecommendationResponse,
    SimulationState,
    SourceType,
    VerdictCode,
)

logger = logging.getLogger(__name__)

VERDICT_LABELS: dict[VerdictCode, str] = {
    VerdictCode.MORE_FAVOURABLE: "More favourable based on available evidence",
    VerdictCode.CAUTION: "Caution: additional verification recommended",
    VerdictCode.INSUFFICIENT: "Insufficient reliable data",
}

_SLUG_RE = re.compile(r"[^a-z0-9]+")
_ADMIN_KEY_HEADER = APIKeyHeader(name="X-Admin-Key", auto_error=False)


class APIError(Exception):
    """Application exception rendered into the standard /v1 error envelope."""

    def __init__(self, status_code: int, code: str, message: str) -> None:
        super().__init__(message)
        self.status_code = status_code
        self.code = code
        self.message = message


def utc_now() -> datetime:
    """Return timezone-aware current UTC datetime."""
    return datetime.now(UTC)


def get_aws_region() -> str:
    """Resolve AWS region, defaulting to locked ap-southeast-2."""
    return (
        os.getenv("AWS_REGION", "").strip()
        or os.getenv("APP_AWS_REGION", "").strip()
        or "ap-southeast-2"
    )


def get_allowed_origins() -> list[str]:
    """Parse explicit CORS origins from ALLOWED_ORIGINS, rejecting wildcards."""
    raw = os.getenv("ALLOWED_ORIGINS", "http://localhost:5173")
    origins: list[str] = []
    for item in raw.split(","):
        origin = item.strip().rstrip("/")
        if not origin:
            continue
        if "*" in origin:
            logger.warning(
                "Wildcard origin in ALLOWED_ORIGINS rejected; use explicit origins."
            )
            continue
        if origin not in origins:
            origins.append(origin)
    if origins:
        return origins
    if os.getenv("AWS_LAMBDA_FUNCTION_NAME"):
        logger.error("No valid explicit origins configured in ALLOWED_ORIGINS.")
        return []
    return ["http://localhost:5173"]


def use_inmemory_repo() -> bool:
    """Return True when local in-memory store mode is enabled.

    Defaults to False when running in Lambda or when DYNAMODB_TABLE is set,
    and fails closed if USE_INMEMORY_REPO is explicitly enabled in Lambda.
    """
    raw = os.getenv("USE_INMEMORY_REPO")
    in_lambda = bool(os.getenv("AWS_LAMBDA_FUNCTION_NAME", "").strip())
    if raw is None or not raw.strip():
        return not in_lambda and not os.getenv("DYNAMODB_TABLE", "").strip()
    enabled = raw.strip().lower() in {"1", "true", "yes", "on"}
    if in_lambda and enabled:
        raise RuntimeError(
            "USE_INMEMORY_REPO=true is forbidden inside AWS Lambda production runtime."
        )
    return enabled


@lru_cache(maxsize=2)
def _fetch_ssm_parameter(param_name: str, region_name: str) -> str:
    """Fetch and decrypt a SecureString SSM parameter once per Lambda cold start."""
    client = boto3.client("ssm", region_name=region_name)
    response = client.get_parameter(Name=param_name, WithDecryption=True)
    value = str(response.get("Parameter", {}).get("Value", "")).strip()
    if not value:
        raise ValueError("SSM parameter value is empty.")
    return value


def get_admin_api_key() -> str | None:
    """Load admin API key from local env override or SSM Parameter Store."""
    if not os.getenv("AWS_LAMBDA_FUNCTION_NAME", "").strip():
        local_override = os.getenv("ADMIN_API_KEY", "").strip()
        if local_override:
            return local_override

    param_name = os.getenv("ADMIN_API_KEY_PARAM", "").strip()
    if not param_name:
        return None

    try:
        return _fetch_ssm_parameter(param_name, get_aws_region())
    except (BotoCoreError, ClientError, ValueError) as exc:
        logger.warning(
            "Unable to load admin API key from SSM parameter %s (%s).",
            param_name,
            type(exc).__name__,
        )
        return None


def require_admin_key(
    x_admin_key: str | None = Security(_ADMIN_KEY_HEADER),
) -> None:
    """FastAPI dependency enforcing constant-time X-Admin-Key validation."""
    if not x_admin_key or not x_admin_key.strip():
        raise APIError(
            status_code=401,
            code="ADMIN_KEY_MISSING",
            message="Missing X-Admin-Key header.",
        )

    expected_key = get_admin_api_key()
    if not expected_key:
        raise APIError(
            status_code=503,
            code="ADMIN_AUTH_UNAVAILABLE",
            message="Admin authentication secret is not configured.",
        )

    if not hmac.compare_digest(
        x_admin_key.strip().encode("utf-8"),
        expected_key.encode("utf-8"),
    ):
        raise APIError(
            status_code=403,
            code="ADMIN_KEY_INVALID",
            message="Invalid X-Admin-Key header.",
        )


def build_simulation_state(
    stale_station_ids: list[str],
    age_offset_mins: int,
) -> SimulationState:
    """Describe stateless simulation flags without altering stored records."""
    active = bool(stale_station_ids) or age_offset_mins > 0
    return SimulationState(
        simulationActive=active,
        ageOffsetMins=age_offset_mins,
        staleStationIds=stale_station_ids,
        bannerText="SIMULATION ACTIVE — STORED DATA UNCHANGED" if active else None,
    )


def _slugify_ground(name: str, city: str) -> str:
    raw = f"{name}-{city}".lower()
    slug = _SLUG_RE.sub("-", raw).strip("-")
    if len(slug) < 2:
        slug = f"ground-{slug or '1'}"
    return slug[:64].rstrip("-")


def _unavailable_cpcb_band() -> IndicativeCpcbBand:
    return IndicativeCpcbBand(
        band="Unavailable",
        aqiRange="N/A",
        isIndicativeEstimate=True,
    )


def _insufficient_breakdown() -> ConfidenceBreakdown:
    return ConfidenceBreakdown(
        proximity=0.0,
        freshness=0.0,
        completeness=0.0,
        reliability=0.0,
        disagreementPenalty=0.0,
        activeCaps=["NO_OBSERVATIONS_AVAILABLE"],
    )


class AirQualityRepository(Protocol):
    """Persistence contract implemented by InMemoryGroundStore and DynamoDBRepository."""

    backend_name: str

    def health_check(self) -> tuple[bool, datetime | None]: ...

    def list_grounds(
        self,
        city: str | None = None,
        include_inactive: bool = False,
    ) -> list[GroundItem]: ...

    def get_ground(self, ground_id: str) -> GroundItem | None: ...

    def create_ground(self, payload: GroundCreateRequest) -> GroundMutationResponse: ...

    def update_ground(
        self,
        ground_id: str,
        payload: GroundUpdateRequest,
    ) -> GroundMutationResponse | None: ...

    def soft_delete_ground(self, ground_id: str) -> GroundItem | None: ...

    def get_ground_stations(
        self,
        ground_id: str,
        radius_km: float,
    ) -> GroundStationsResponse | None: ...

    def get_latest_observation(
        self,
        ground_id: str,
        stale_station_ids: list[str],
        age_offset_mins: int,
    ) -> LatestObservationResponse | None: ...

    def get_observation_history(
        self,
        ground_id: str,
        hours: int,
    ) -> ObservationHistoryResponse | None: ...

    def get_forecast_windows(
        self,
        ground_id: str,
        hours: int,
        slot_length_hrs: int,
    ) -> ForecastWindowsResponse | None: ...

    def get_confidence_detail(
        self,
        ground_id: str,
        stale_station_ids: list[str],
        age_offset_mins: int,
    ) -> ConfidenceDetailResponse | None: ...

    def compare_grounds(
        self,
        ground_ids: list[str],
        stale_station_ids: list[str],
        age_offset_mins: int,
    ) -> CompareResponse: ...

    def get_recommendations(
        self,
        ground_ids: list[str],
        window_start_utc: datetime | None,
        duration_hrs: int,
        stale_station_ids: list[str],
        age_offset_mins: int,
    ) -> RecommendationResponse: ...

    def get_ingestion_status(self, limit: int) -> AdminIngestionStatusResponse: ...


class InMemoryGroundStore:
    """Thread-safe local repository for ground CRUD and honest empty responses."""

    backend_name = "inmemory"

    def __init__(self) -> None:
        self._lock = RLock()
        self._grounds: dict[str, GroundItem] = {}

    def health_check(self) -> tuple[bool, datetime | None]:
        return True, None

    def list_grounds(
        self,
        city: str | None = None,
        include_inactive: bool = False,
    ) -> list[GroundItem]:
        with self._lock:
            items = list(self._grounds.values())
        if not include_inactive:
            items = [item for item in items if item.active]
        if city:
            target = city.strip().lower()
            items = [item for item in items if item.city.lower() == target]
        items.sort(key=lambda g: g.name.lower())
        return items

    def get_ground(self, ground_id: str) -> GroundItem | None:
        with self._lock:
            return self._grounds.get(ground_id)

    def create_ground(self, payload: GroundCreateRequest) -> GroundMutationResponse:
        now = utc_now()
        ground_id = payload.groundId or _slugify_ground(payload.name, payload.city)
        with self._lock:
            if ground_id in self._grounds:
                raise APIError(
                    status_code=409,
                    code="GROUND_ALREADY_EXISTS",
                    message=f"Ground '{ground_id}' already exists.",
                )
            item = GroundItem(
                groundId=ground_id,
                name=payload.name,
                city=payload.city,
                lat=payload.lat,
                lon=payload.lon,
                surface=payload.surface,
                maxRadiusKm=payload.maxRadiusKm,
                active=payload.active,
                createdAtUtc=now,
                updatedAtUtc=now,
                latestSnapshot=None,
            )
            self._grounds[ground_id] = item
        return GroundMutationResponse(
            ground=item,
            nearbyStationsBound=0,
            message="Ground created in local in-memory store.",
        )

    def update_ground(
        self,
        ground_id: str,
        payload: GroundUpdateRequest,
    ) -> GroundMutationResponse | None:
        now = utc_now()
        with self._lock:
            existing = self._grounds.get(ground_id)
            if existing is None:
                return None
            updated = existing.model_copy(
                update={
                    "name": payload.name if payload.name is not None else existing.name,
                    "city": payload.city if payload.city is not None else existing.city,
                    "lat": payload.lat if payload.lat is not None else existing.lat,
                    "lon": payload.lon if payload.lon is not None else existing.lon,
                    "surface": payload.surface
                    if payload.surface is not None
                    else existing.surface,
                    "maxRadiusKm": payload.maxRadiusKm
                    if payload.maxRadiusKm is not None
                    else existing.maxRadiusKm,
                    "active": payload.active
                    if payload.active is not None
                    else existing.active,
                    "updatedAtUtc": now,
                }
            )
            self._grounds[ground_id] = updated
        return GroundMutationResponse(
            ground=updated,
            nearbyStationsBound=0,
            message="Ground updated in local in-memory store.",
        )

    def soft_delete_ground(self, ground_id: str) -> GroundItem | None:
        now = utc_now()
        with self._lock:
            existing = self._grounds.get(ground_id)
            if existing is None:
                return None
            updated = existing.model_copy(update={"active": False, "updatedAtUtc": now})
            self._grounds[ground_id] = updated
            return updated

    def get_ground_stations(
        self,
        ground_id: str,
        radius_km: float,
    ) -> GroundStationsResponse | None:
        if self.get_ground(ground_id) is None:
            return None
        return GroundStationsResponse(
            groundId=ground_id,
            radiusKm=radius_km,
            stations=[],
            count=0,
            generatedAtUtc=utc_now(),
        )

    def get_latest_observation(
        self,
        ground_id: str,
        stale_station_ids: list[str],
        age_offset_mins: int,
    ) -> LatestObservationResponse | None:
        if self.get_ground(ground_id) is None:
            return None
        return LatestObservationResponse(
            groundId=ground_id,
            estimatedPm25=None,
            sourceType=SourceType.UNAVAILABLE,
            confidenceScore=0,
            confidenceBand=ConfidenceBand.INSUFFICIENT,
            freshnessTier=FreshnessTier.EXPIRED,
            indicativeCpcbBand=_unavailable_cpcb_band(),
            observedAtUtc=None,
            ingestedAtUtc=None,
            lastReportedAgo="No readings ingested",
            readings=PollutantReadings(),
            contributors=[],
            disclosures=[
                "No live station observations or model forecasts are stored yet."
            ],
            sourceAttributions=[],
            simulation=build_simulation_state(stale_station_ids, age_offset_mins),
        )

    def get_observation_history(
        self,
        ground_id: str,
        hours: int,
    ) -> ObservationHistoryResponse | None:
        if self.get_ground(ground_id) is None:
            return None
        return ObservationHistoryResponse(
            groundId=ground_id,
            hours=hours,
            points=[],
            count=0,
            hasRealHistory=False,
            message=(
                "No real ingested observations available yet. Historical trends remain "
                "empty until scheduled ingestion writes real station records."
            ),
            sourceAttributions=[],
        )

    def get_forecast_windows(
        self,
        ground_id: str,
        hours: int,
        slot_length_hrs: int,
    ) -> ForecastWindowsResponse | None:
        if self.get_ground(ground_id) is None:
            return None
        return ForecastWindowsResponse(
            groundId=ground_id,
            hours=hours,
            slotLengthHrs=slot_length_hrs,
            sourceType=SourceType.UNAVAILABLE,
            modelNotice=MODEL_GRID_NOTICE,
            hourly=[],
            rankedSlots=[],
            sourceAttribution=None,
        )

    def get_confidence_detail(
        self,
        ground_id: str,
        stale_station_ids: list[str],
        age_offset_mins: int,
    ) -> ConfidenceDetailResponse | None:
        if self.get_ground(ground_id) is None:
            return None
        return ConfidenceDetailResponse(
            groundId=ground_id,
            confidenceScore=0,
            confidenceBand=ConfidenceBand.INSUFFICIENT,
            freshnessTier=FreshnessTier.EXPIRED,
            sourceType=SourceType.UNAVAILABLE,
            observedAtUtc=None,
            ingestedAtUtc=None,
            breakdown=_insufficient_breakdown(),
            disagreementFlag=False,
            disclosures=[
                "No live station observations or model forecasts are stored yet."
            ],
            contributors=[],
            simulation=build_simulation_state(stale_station_ids, age_offset_mins),
        )

    def _build_compare_entry(self, ground: GroundItem) -> CompareGroundEntry:
        return CompareGroundEntry(
            groundId=ground.groundId,
            groundName=ground.name,
            city=ground.city,
            estimatedPm25=None,
            confidenceScore=0,
            confidenceBand=ConfidenceBand.INSUFFICIENT,
            freshnessTier=FreshnessTier.EXPIRED,
            sourceType=SourceType.UNAVAILABLE,
            indicativeCpcbBand=_unavailable_cpcb_band(),
            observedAtUtc=None,
            ingestedAtUtc=None,
            lastReportedAgo="No readings ingested",
            reason="No ingested station observations or model forecasts are available yet.",
            breakdown=_insufficient_breakdown(),
            disagreementFlag=False,
            disclosures=[
                "No live station observations or model forecasts are stored yet."
            ],
            contributors=[],
        )

    def _resolve_grounds_or_404(self, ground_ids: list[str]) -> list[GroundItem]:
        resolved: list[GroundItem] = []
        missing: list[str] = []
        for ground_id in ground_ids:
            ground = self.get_ground(ground_id)
            if ground is None or not ground.active:
                missing.append(ground_id)
            else:
                resolved.append(ground)
        if missing:
            raise APIError(
                status_code=404,
                code="GROUND_NOT_FOUND",
                message=f"Active ground(s) not found: {', '.join(missing)}.",
            )
        return resolved

    def compare_grounds(
        self,
        ground_ids: list[str],
        stale_station_ids: list[str],
        age_offset_mins: int,
    ) -> CompareResponse:
        grounds = self._resolve_grounds_or_404(ground_ids)
        entries = [self._build_compare_entry(g) for g in grounds]
        return CompareResponse(
            grounds=entries,
            winnerGroundId=None,
            verdict=VerdictCode.INSUFFICIENT,
            verdictLabel=VERDICT_LABELS[VerdictCode.INSUFFICIENT],
            summaryReason=(
                "Insufficient reliable data: no live observations or model forecasts "
                "have been ingested for the selected grounds."
            ),
            missingDataDisclosures=[
                f"{g.groundId}: awaiting live station or model forecast ingestion."
                for g in grounds
            ],
            simulation=build_simulation_state(stale_station_ids, age_offset_mins),
            generatedAtUtc=utc_now(),
        )

    def get_recommendations(
        self,
        ground_ids: list[str],
        window_start_utc: datetime | None,
        duration_hrs: int,
        stale_station_ids: list[str],
        age_offset_mins: int,
    ) -> RecommendationResponse:
        grounds = self._resolve_grounds_or_404(ground_ids)
        entries = [self._build_compare_entry(g) for g in grounds]
        return RecommendationResponse(
            groundIds=ground_ids,
            winnerGroundId=None,
            verdict=VerdictCode.INSUFFICIENT,
            verdictLabel=VERDICT_LABELS[VerdictCode.INSUFFICIENT],
            summaryReason=(
                "Insufficient reliable data: no live observations or model forecasts "
                "have been ingested for the selected grounds."
            ),
            windowStartUtc=window_start_utc,
            durationHrs=duration_hrs,
            groundsEvaluated=entries,
            missingDataDisclosures=[
                f"{g.groundId}: awaiting live station or model forecast ingestion."
                for g in grounds
            ],
            simulation=build_simulation_state(stale_station_ids, age_offset_mins),
            generatedAtUtc=utc_now(),
        )

    def get_ingestion_status(self, limit: int) -> AdminIngestionStatusResponse:
        _ = limit
        return AdminIngestionStatusResponse(
            runs=[],
            providers=[],
            totalRunsReturned=0,
            checkedAtUtc=utc_now(),
        )


_INMEMORY_SINGLETON = InMemoryGroundStore()


def get_inmemory_store() -> InMemoryGroundStore:
    """Return the process-wide InMemoryGroundStore instance."""
    return _INMEMORY_SINGLETON


def get_repository() -> AirQualityRepository:
    """Resolve active repository backend according to USE_INMEMORY_REPO."""
    if use_inmemory_repo():
        return get_inmemory_store()

    try:
        from backend.adapters.dynamodb_repo import get_dynamodb_repository
    except ImportError as exc:
        raise APIError(
            status_code=503,
            code="REPOSITORY_NOT_AVAILABLE",
            message=(
                "DynamoDB repository adapter is not yet integrated. "
                "Set USE_INMEMORY_REPO=true for local development."
            ),
        ) from exc

    return get_dynamodb_repository()
