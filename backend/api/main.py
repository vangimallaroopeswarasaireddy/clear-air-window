"""FastAPI application for Clear Air Window /v1 REST endpoints."""

from __future__ import annotations

import logging
import re
import uuid
from datetime import UTC, datetime
from typing import Annotated

from botocore.exceptions import BotoCoreError, ClientError
from fastapi import Depends, FastAPI, Path, Query, Request, status
from fastapi.exceptions import RequestValidationError
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from starlette.exceptions import HTTPException as StarletteHTTPException

from backend.api.deps import (
    AirQualityRepository,
    APIError,
    get_allowed_origins,
    get_aws_region,
    get_repository,
    require_admin_key,
    use_inmemory_repo,
    utc_now,
)
from backend.api.schemas import (
    AdminIngestionStatusResponse,
    CompareResponse,
    ConfidenceDetailResponse,
    ErrorDetail,
    ErrorResponse,
    ForecastWindowsResponse,
    GroundCreateRequest,
    GroundListResponse,
    GroundMutationResponse,
    GroundStationsResponse,
    GroundUpdateRequest,
    HealthResponse,
    LatestObservationResponse,
    ObservationHistoryResponse,
    RecommendationResponse,
)

logger = logging.getLogger(__name__)

API_VERSION = "0.1.0"
GROUND_ID_PATTERN = r"^[a-z0-9]+(?:-[a-z0-9]+)*$"
GroundIdPath = Annotated[
    str,
    Path(min_length=2, max_length=64, pattern=GROUND_ID_PATTERN),
]
RepoDep = Annotated[AirQualityRepository, Depends(get_repository)]
_SAFE_REQUEST_ID_RE = re.compile(r"^[A-Za-z0-9._-]{1,64}\Z")
_GROUND_ID_RE = re.compile(r"^[a-z0-9]+(?:-[a-z0-9]+)*\Z")
_STATION_ID_RE = re.compile(r"^[A-Za-z0-9_-]{1,64}\Z")
MAX_STALE_STATION_IDS = 20
MAX_STALE_STATION_QUERY_LEN = 512

_HTTP_STATUS_CODES: dict[int, str] = {
    400: "BAD_REQUEST",
    401: "UNAUTHORIZED",
    403: "FORBIDDEN",
    404: "NOT_FOUND",
    405: "METHOD_NOT_ALLOWED",
    409: "CONFLICT",
    422: "VALIDATION_ERROR",
    429: "RATE_LIMITED",
    500: "INTERNAL_ERROR",
    503: "SERVICE_UNAVAILABLE",
}


def _get_request_id(request: Request) -> str:
    existing = getattr(request.state, "request_id", None)
    if isinstance(existing, str) and existing:
        return existing
    inbound = request.headers.get("X-Request-Id", "").strip()
    if inbound and _SAFE_REQUEST_ID_RE.match(inbound):
        req_id = inbound
    else:
        req_id = str(uuid.uuid4())
    request.state.request_id = req_id
    return req_id


def _error_response(
    status_code: int,
    code: str,
    message: str,
    request_id: str,
) -> JSONResponse:
    body = ErrorResponse(
        error=ErrorDetail(code=code, message=message, requestId=request_id)
    )
    return JSONResponse(
        status_code=status_code,
        content=body.model_dump(mode="json"),
        headers={"X-Request-Id": request_id},
    )


def _parse_csv_ids(raw: str | None) -> list[str]:
    if not raw:
        return []
    seen: set[str] = set()
    items: list[str] = []
    for part in raw.split(","):
        cleaned = part.strip()
        if cleaned and cleaned not in seen:
            seen.add(cleaned)
            items.append(cleaned)
    return items


def _parse_stale_station_ids(raw: str | None) -> list[str]:
    if not raw:
        return []
    if len(raw) > MAX_STALE_STATION_QUERY_LEN:
        raise APIError(
            status_code=422,
            code="VALIDATION_ERROR",
            message=f"staleStationIds exceeds maximum length ({MAX_STALE_STATION_QUERY_LEN}).",
        )
    ids = _parse_csv_ids(raw)
    if len(ids) > MAX_STALE_STATION_IDS:
        raise APIError(
            status_code=422,
            code="VALIDATION_ERROR",
            message=f"staleStationIds allows at most {MAX_STALE_STATION_IDS} station IDs.",
        )
    invalid = [sid for sid in ids if not _STATION_ID_RE.match(sid)]
    if invalid:
        sample = ", ".join(sid[:24] for sid in invalid[:5])
        raise APIError(
            status_code=422,
            code="VALIDATION_ERROR",
            message=f"Invalid station ID format: {sample}.",
        )
    return ids


def _parse_ground_ids(raw: str, min_items: int, max_items: int) -> list[str]:
    ids = _parse_csv_ids(raw)
    if len(ids) < min_items or len(ids) > max_items:
        raise APIError(
            status_code=422,
            code="VALIDATION_ERROR",
            message=(
                f"groundIds must contain between {min_items} and {max_items} "
                f"unique ground IDs (got {len(ids)})."
            ),
        )
    invalid = [
        gid
        for gid in ids
        if not (2 <= len(gid) <= 64 and _GROUND_ID_RE.match(gid))
    ]
    if invalid:
        sample = ", ".join(gid[:40] for gid in invalid[:5])
        raise APIError(
            status_code=422,
            code="VALIDATION_ERROR",
            message=f"Invalid ground ID format: {sample}.",
        )
    return ids


def _cors_headers_for_error(request: Request) -> dict[str, str]:
    origin = request.headers.get("origin", "").strip().rstrip("/")
    if origin and origin in get_allowed_origins():
        return {
            "Access-Control-Allow-Origin": origin,
            "Access-Control-Expose-Headers": "X-Request-Id",
            "Vary": "Origin",
        }
    return {}


def create_app() -> FastAPI:
    """Construct and configure the Clear Air Window FastAPI application."""
    application = FastAPI(
        title="Clear Air Window API",
        version=API_VERSION,
        description=(
            "Confidence-aware environmental intelligence API decoupling air-quality "
            "concentration estimates (ug/m3) from monitoring evidence confidence (0-100)."
        ),
        responses={
            400: {"model": ErrorResponse},
            401: {"model": ErrorResponse},
            403: {"model": ErrorResponse},
            404: {"model": ErrorResponse},
            409: {"model": ErrorResponse},
            422: {"model": ErrorResponse},
            500: {"model": ErrorResponse},
            503: {"model": ErrorResponse},
        },
    )

    @application.middleware("http")
    async def request_id_middleware(request: Request, call_next):  # type: ignore[no-untyped-def]
        req_id = _get_request_id(request)
        response = await call_next(request)
        response.headers["X-Request-Id"] = req_id
        return response

    # Registered after request_id_middleware so CORS wraps all routes and errors.
    application.add_middleware(
        CORSMiddleware,
        allow_origins=get_allowed_origins(),
        allow_credentials=False,
        allow_methods=["GET", "POST", "PUT", "DELETE", "OPTIONS"],
        allow_headers=["Content-Type", "X-Admin-Key", "X-Request-Id"],
        expose_headers=["X-Request-Id"],
        max_age=600,
    )

    @application.exception_handler(APIError)
    async def api_error_handler(request: Request, exc: APIError) -> JSONResponse:
        return _error_response(
            status_code=exc.status_code,
            code=exc.code,
            message=exc.message,
            request_id=_get_request_id(request),
        )

    @application.exception_handler(StarletteHTTPException)
    async def http_exception_handler(
        request: Request,
        exc: StarletteHTTPException,
    ) -> JSONResponse:
        code = _HTTP_STATUS_CODES.get(exc.status_code, f"HTTP_{exc.status_code}")
        detail = exc.detail if isinstance(exc.detail, str) else "Request failed."
        return _error_response(
            status_code=exc.status_code,
            code=code,
            message=detail,
            request_id=_get_request_id(request),
        )

    @application.exception_handler(RequestValidationError)
    async def validation_exception_handler(
        request: Request,
        exc: RequestValidationError,
    ) -> JSONResponse:
        parts: list[str] = []
        for err in exc.errors()[:5]:
            loc = ".".join(str(segment) for segment in err.get("loc", []))
            msg = str(err.get("msg", "Invalid value"))
            parts.append(f"{loc}: {msg}" if loc else msg)
        summary = "; ".join(parts) if parts else "Request validation failed."
        return _error_response(
            status_code=422,
            code="VALIDATION_ERROR",
            message=summary,
            request_id=_get_request_id(request),
        )

    @application.exception_handler(BotoCoreError)
    @application.exception_handler(ClientError)
    async def database_exception_handler(
        request: Request,
        exc: Exception,
    ) -> JSONResponse:
        req_id = _get_request_id(request)
        logger.error("Storage error for requestId=%s: %s", req_id, type(exc).__name__)
        resp = _error_response(
            status_code=503,
            code="DATABASE_UNAVAILABLE",
            message="The backing data store is temporarily unavailable.",
            request_id=req_id,
        )
        for header_name, header_val in _cors_headers_for_error(request).items():
            resp.headers[header_name] = header_val
        return resp

    @application.exception_handler(Exception)
    async def unhandled_exception_handler(
        request: Request,
        exc: Exception,
    ) -> JSONResponse:
        req_id = _get_request_id(request)
        # Never attach raw exception message/traceback to logs (may contain secrets).
        logger.error("Unhandled error for requestId=%s: %s", req_id, type(exc).__name__)
        resp = _error_response(
            status_code=500,
            code="INTERNAL_ERROR",
            message="An unexpected internal error occurred.",
            request_id=req_id,
        )
        for header_name, header_val in _cors_headers_for_error(request).items():
            resp.headers[header_name] = header_val
        return resp

    @application.get(
        "/v1/health",
        response_model=HealthResponse,
        tags=["System"],
        summary="Service liveness and storage health check",
    )
    def get_health() -> HealthResponse:
        checked_at = utc_now()
        region = get_aws_region()
        if use_inmemory_repo():
            repo = get_repository()
            ok, last_ingest = repo.health_check()
            return HealthResponse(
                status="ok" if ok else "degraded",
                version=API_VERSION,
                region=region,
                storageBackend="inmemory",
                dynamodbReachable=False,
                lastIngestUtc=last_ingest,
                checkedAtUtc=checked_at,
            )

        try:
            repo = get_repository()
            ok, last_ingest = repo.health_check()
            return HealthResponse(
                status="ok" if ok else "degraded",
                version=API_VERSION,
                region=region,
                storageBackend="dynamodb",
                dynamodbReachable=ok,
                lastIngestUtc=last_ingest,
                checkedAtUtc=checked_at,
            )
        except APIError:
            return HealthResponse(
                status="degraded",
                version=API_VERSION,
                region=region,
                storageBackend="dynamodb",
                dynamodbReachable=False,
                lastIngestUtc=None,
                checkedAtUtc=checked_at,
            )

    @application.get(
        "/v1/grounds",
        response_model=GroundListResponse,
        tags=["Grounds"],
        summary="List cricket grounds and latest snapshots",
    )
    def list_grounds(
        repo: RepoDep,
        city: Annotated[str | None, Query(max_length=64)] = None,
        includeInactive: bool = False,
    ) -> GroundListResponse:
        items = repo.list_grounds(city=city, include_inactive=includeInactive)
        return GroundListResponse(
            grounds=items,
            count=len(items),
            generatedAtUtc=utc_now(),
        )

    @application.post(
        "/v1/grounds",
        response_model=GroundMutationResponse,
        status_code=status.HTTP_201_CREATED,
        tags=["Grounds", "Admin"],
        summary="Create a cricket ground (stations bound during scheduled ingestion)",
        dependencies=[Depends(require_admin_key)],
    )
    def create_ground(
        payload: GroundCreateRequest,
        repo: RepoDep,
    ) -> GroundMutationResponse:
        return repo.create_ground(payload)

    @application.put(
        "/v1/grounds/{ground_id}",
        response_model=GroundMutationResponse,
        tags=["Grounds", "Admin"],
        summary="Update ground metadata or coordinates (stations refreshed on ingestion)",
        dependencies=[Depends(require_admin_key)],
    )
    def update_ground(
        ground_id: GroundIdPath,
        payload: GroundUpdateRequest,
        repo: RepoDep,
    ) -> GroundMutationResponse:
        result = repo.update_ground(ground_id, payload)
        if result is None:
            raise APIError(
                status_code=404,
                code="GROUND_NOT_FOUND",
                message=f"Ground '{ground_id}' was not found.",
            )
        return result

    @application.delete(
        "/v1/grounds/{ground_id}",
        response_model=GroundMutationResponse,
        tags=["Grounds", "Admin"],
        summary="Soft-delete a cricket ground (active=false)",
        dependencies=[Depends(require_admin_key)],
    )
    def delete_ground(
        ground_id: GroundIdPath,
        repo: RepoDep,
    ) -> GroundMutationResponse:
        deleted = repo.soft_delete_ground(ground_id)
        if deleted is None:
            raise APIError(
                status_code=404,
                code="GROUND_NOT_FOUND",
                message=f"Ground '{ground_id}' was not found.",
            )
        return GroundMutationResponse(
            ground=deleted,
            nearbyStationsBound=0,
            message=f"Ground '{ground_id}' soft-deleted (active=false).",
        )

    @application.get(
        "/v1/grounds/{ground_id}/stations",
        response_model=GroundStationsResponse,
        tags=["Stations"],
        summary="List nearby monitoring stations for a ground",
    )
    def get_ground_stations(
        ground_id: GroundIdPath,
        repo: RepoDep,
        radiusKm: Annotated[float, Query(gt=0.0, le=50.0, allow_inf_nan=False)] = 25.0,
    ) -> GroundStationsResponse:
        result = repo.get_ground_stations(ground_id, radiusKm)
        if result is None:
            raise APIError(
                status_code=404,
                code="GROUND_NOT_FOUND",
                message=f"Ground '{ground_id}' was not found.",
            )
        return result

    @application.get(
        "/v1/grounds/{ground_id}/observations/latest",
        response_model=LatestObservationResponse,
        tags=["Observations"],
        summary="Get latest weighted ground-station reading or labeled model fallback",
    )
    def get_latest_observation(
        ground_id: GroundIdPath,
        repo: RepoDep,
        staleStationIds: str | None = None,
        ageOffsetMins: Annotated[int, Query(ge=0, le=10080)] = 0,
    ) -> LatestObservationResponse:
        result = repo.get_latest_observation(
            ground_id=ground_id,
            stale_station_ids=_parse_stale_station_ids(staleStationIds),
            age_offset_mins=ageOffsetMins,
        )
        if result is None:
            raise APIError(
                status_code=404,
                code="GROUND_NOT_FOUND",
                message=f"Ground '{ground_id}' was not found.",
            )
        return result

    @application.get(
        "/v1/grounds/{ground_id}/observations/history",
        response_model=ObservationHistoryResponse,
        tags=["Observations"],
        summary="Get real ingested observation history (never synthetically backfilled)",
    )
    def get_observation_history(
        ground_id: GroundIdPath,
        repo: RepoDep,
        hours: Annotated[int, Query(ge=1, le=720)] = 24,
    ) -> ObservationHistoryResponse:
        result = repo.get_observation_history(ground_id=ground_id, hours=hours)
        if result is None:
            raise APIError(
                status_code=404,
                code="GROUND_NOT_FOUND",
                message=f"Ground '{ground_id}' was not found.",
            )
        return result

    @application.get(
        "/v1/grounds/{ground_id}/windows",
        response_model=ForecastWindowsResponse,
        tags=["Forecasts"],
        summary="Get hourly CAMS forecasts and ranked practice time slots",
    )
    def get_forecast_windows(
        ground_id: GroundIdPath,
        repo: RepoDep,
        hours: Annotated[int, Query(ge=1, le=120)] = 48,
        slotLengthHrs: Annotated[int, Query(ge=1, le=6)] = 2,
    ) -> ForecastWindowsResponse:
        result = repo.get_forecast_windows(
            ground_id=ground_id,
            hours=hours,
            slot_length_hrs=slotLengthHrs,
        )
        if result is None:
            raise APIError(
                status_code=404,
                code="GROUND_NOT_FOUND",
                message=f"Ground '{ground_id}' was not found.",
            )
        return result

    @application.get(
        "/v1/grounds/{ground_id}/confidence",
        response_model=ConfidenceDetailResponse,
        tags=["Confidence"],
        summary="Get full confidence factor breakdown and active hard caps",
    )
    def get_confidence_detail(
        ground_id: GroundIdPath,
        repo: RepoDep,
        staleStationIds: str | None = None,
        ageOffsetMins: Annotated[int, Query(ge=0, le=10080)] = 0,
    ) -> ConfidenceDetailResponse:
        result = repo.get_confidence_detail(
            ground_id=ground_id,
            stale_station_ids=_parse_stale_station_ids(staleStationIds),
            age_offset_mins=ageOffsetMins,
        )
        if result is None:
            raise APIError(
                status_code=404,
                code="GROUND_NOT_FOUND",
                message=f"Ground '{ground_id}' was not found.",
            )
        return result

    @application.get(
        "/v1/compare",
        response_model=CompareResponse,
        tags=["Comparison"],
        summary="Compare 2 to 4 grounds on decoupled concentration and confidence axes",
    )
    def compare_grounds(
        groundIds: Annotated[str, Query(min_length=2)],
        repo: RepoDep,
        staleStationIds: str | None = None,
        ageOffsetMins: Annotated[int, Query(ge=0, le=10080)] = 0,
    ) -> CompareResponse:
        parsed_ids = _parse_ground_ids(groundIds, min_items=2, max_items=4)
        return repo.compare_grounds(
            ground_ids=parsed_ids,
            stale_station_ids=_parse_stale_station_ids(staleStationIds),
            age_offset_mins=ageOffsetMins,
        )

    @application.get(
        "/v1/recommendations",
        response_model=RecommendationResponse,
        tags=["Comparison"],
        summary="Get structured recommendation verdict and missing-data disclosures",
    )
    def get_recommendations(
        groundIds: Annotated[str, Query(min_length=2)],
        repo: RepoDep,
        windowStartUtc: Annotated[datetime | None, Query()] = None,
        durationHrs: Annotated[int, Query(ge=1, le=6)] = 2,
        staleStationIds: str | None = None,
        ageOffsetMins: Annotated[int, Query(ge=0, le=10080)] = 0,
    ) -> RecommendationResponse:
        parsed_ids = _parse_ground_ids(groundIds, min_items=1, max_items=4)
        normalized_start: datetime | None = windowStartUtc
        if normalized_start is not None:
            try:
                if normalized_start.tzinfo is None:
                    normalized_start = normalized_start.replace(tzinfo=UTC)
                else:
                    normalized_start = normalized_start.astimezone(UTC)
            except OverflowError as exc:
                raise APIError(
                    status_code=422,
                    code="VALIDATION_ERROR",
                    message="windowStartUtc is out of supported UTC timestamp range.",
                ) from exc
        return repo.get_recommendations(
            ground_ids=parsed_ids,
            window_start_utc=normalized_start,
            duration_hrs=durationHrs,
            stale_station_ids=_parse_stale_station_ids(staleStationIds),
            age_offset_mins=ageOffsetMins,
        )

    @application.get(
        "/v1/admin/ingestion-status",
        response_model=AdminIngestionStatusResponse,
        tags=["Admin"],
        summary="Inspect recent ingestion run logs and upstream provider health",
        dependencies=[Depends(require_admin_key)],
    )
    def get_ingestion_status(
        repo: RepoDep,
        limit: Annotated[int, Query(ge=1, le=100)] = 20,
    ) -> AdminIngestionStatusResponse:
        return repo.get_ingestion_status(limit=limit)

    return application


app = create_app()
