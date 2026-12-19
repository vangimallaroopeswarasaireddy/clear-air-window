"""Pydantic v2 request and response schemas for the Clear Air Window /v1 API."""

from __future__ import annotations

from datetime import datetime
from enum import Enum
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field, field_validator, model_validator


class StrictModel(BaseModel):
    """Base response model rejecting non-finite floats (NaN/Inf)."""

    model_config = ConfigDict(allow_inf_nan=False, populate_by_name=True)


class StrictRequestModel(BaseModel):
    """Base request model rejecting NaN/Inf, unknown fields, and raw edge whitespace."""

    model_config = ConfigDict(
        allow_inf_nan=False,
        extra="forbid",
        str_strip_whitespace=True,
    )


class ConfidenceBand(str, Enum):
    HIGH = "HIGH"
    MEDIUM = "MEDIUM"
    LOW = "LOW"
    INSUFFICIENT = "INSUFFICIENT"


class FreshnessTier(str, Enum):
    VERY_FRESH = "VERY_FRESH"
    FRESH = "FRESH"
    AGING = "AGING"
    STALE = "STALE"
    EXPIRED = "EXPIRED"


class SourceType(str, Enum):
    GROUND_STATION = "ground_station"
    MODEL_FORECAST = "model_forecast"
    MODEL_FALLBACK = "model_fallback"
    UNAVAILABLE = "unavailable"


class VerdictCode(str, Enum):
    MORE_FAVOURABLE = "MORE_FAVOURABLE"
    CAUTION = "CAUTION"
    INSUFFICIENT = "INSUFFICIENT"


CPCB_INDICATIVE_DISCLAIMER = (
    "Indicative CPCB band estimate from short-interval readings; official India CPCB "
    "NAQI requires 24-hour averages for PM2.5/PM10 and 8-hour averages for CO/O3."
)

CPCB_METHODOLOGY_NOTE = (
    "Raw concentrations are reported in ug/m3 alongside observation timestamps. "
    "India CPCB National AQI bands are never mixed with the US EPA AQI scale."
)

MODEL_GRID_NOTICE = (
    "Open-Meteo Air Quality forecasts come from the ~45 km CAMS Global grid "
    "(model_forecast / model_fallback), not from a local ground station."
)


class ErrorDetail(StrictModel):
    code: str
    message: str
    requestId: str


class ErrorResponse(StrictModel):
    error: ErrorDetail


class PollutantReadings(StrictModel):
    pm25: float | None = Field(default=None, ge=0.0)
    pm10: float | None = Field(default=None, ge=0.0)
    no2: float | None = Field(default=None, ge=0.0)
    so2: float | None = Field(default=None, ge=0.0)
    co: float | None = Field(default=None, ge=0.0)
    o3: float | None = Field(default=None, ge=0.0)
    units: Literal["ug/m3"] = "ug/m3"


class IndicativeCpcbBand(StrictModel):
    band: str
    aqiRange: str
    scale: Literal["INDIA_CPCB_INDICATIVE"] = "INDIA_CPCB_INDICATIVE"
    isIndicativeEstimate: bool = True
    disclaimer: str = CPCB_INDICATIVE_DISCLAIMER


class ConfidenceBreakdown(StrictModel):
    proximity: float = Field(..., ge=0.0, le=35.0)
    freshness: float = Field(..., ge=0.0, le=35.0)
    completeness: float = Field(..., ge=0.0, le=15.0)
    reliability: float = Field(..., ge=0.0, le=15.0)
    disagreementPenalty: float = Field(..., ge=-15.0, le=0.0)
    activeCaps: list[str] = Field(default_factory=list)


class SimulationState(StrictModel):
    simulationActive: bool = False
    ageOffsetMins: int = Field(default=0, ge=0, le=10080)
    staleStationIds: list[str] = Field(default_factory=list)
    bannerText: str | None = None


class SourceAttribution(StrictModel):
    providerId: str
    displayName: str
    attributionText: str
    termsUrl: str | None = None


class ContributorStation(StrictModel):
    stationId: str
    stationName: str | None = None
    provider: str
    owner: str | None = None
    distanceKm: float = Field(..., ge=0.0)
    ageMins: float | None = Field(default=None, ge=0.0)
    pm25: float | None = Field(default=None, ge=0.0)
    weightShare: float = Field(..., ge=0.0, le=1.0)
    status: FreshnessTier
    isMonitor: bool
    observedAtUtc: datetime | None = None
    ingestedAtUtc: datetime | None = None
    simulatedStale: bool = False


class GroundCreateRequest(StrictRequestModel):
    groundId: str | None = Field(
        default=None,
        min_length=2,
        max_length=64,
        pattern=r"^[a-z0-9]+(?:-[a-z0-9]+)*$",
        description="Optional lowercase URL-safe slug; generated from name if omitted.",
    )
    name: str = Field(..., min_length=2, max_length=120)
    city: str = Field(..., min_length=2, max_length=64)
    lat: float = Field(..., ge=-90.0, le=90.0)
    lon: float = Field(..., ge=-180.0, le=180.0)
    surface: str = Field(default="turf", min_length=2, max_length=32)
    maxRadiusKm: float = Field(default=25.0, gt=0.0, le=50.0)
    active: bool = True

    @field_validator("name", "city", "surface")
    @classmethod
    def _reject_blank(cls, value: str) -> str:
        if not value.strip():
            raise ValueError("Field cannot be empty or whitespace only.")
        return value


class GroundUpdateRequest(StrictRequestModel):
    name: str | None = Field(default=None, min_length=2, max_length=120)
    city: str | None = Field(default=None, min_length=2, max_length=64)
    lat: float | None = Field(default=None, ge=-90.0, le=90.0)
    lon: float | None = Field(default=None, ge=-180.0, le=180.0)
    surface: str | None = Field(default=None, min_length=2, max_length=32)
    maxRadiusKm: float | None = Field(default=None, gt=0.0, le=50.0)
    active: bool | None = None

    @field_validator("name", "city", "surface")
    @classmethod
    def _reject_blank_optional(cls, value: str | None) -> str | None:
        if value is not None and not value.strip():
            raise ValueError("Field cannot be empty or whitespace only.")
        return value

    @model_validator(mode="after")
    def _require_at_least_one_field(self) -> GroundUpdateRequest:
        if all(
            getattr(self, field) is None
            for field in ("name", "city", "lat", "lon", "surface", "maxRadiusKm", "active")
        ):
            raise ValueError("At least one field must be provided for update.")
        return self


class GroundSnapshotSummary(StrictModel):
    estimatedPm25: float | None = Field(default=None, ge=0.0)
    units: Literal["ug/m3"] = "ug/m3"
    confidenceScore: int = Field(..., ge=0, le=100)
    confidenceBand: ConfidenceBand
    freshnessTier: FreshnessTier
    sourceType: SourceType
    verdict: VerdictCode
    verdictLabel: str
    indicativeCpcbBand: IndicativeCpcbBand
    observedAtUtc: datetime | None = None
    ingestedAtUtc: datetime | None = None
    nearestStationDistanceKm: float | None = Field(default=None, ge=0.0)


class GroundItem(StrictModel):
    groundId: str
    name: str
    city: str
    lat: float = Field(..., ge=-90.0, le=90.0)
    lon: float = Field(..., ge=-180.0, le=180.0)
    surface: str
    maxRadiusKm: float = Field(..., gt=0.0, le=50.0)
    active: bool
    createdAtUtc: datetime
    updatedAtUtc: datetime
    latestSnapshot: GroundSnapshotSummary | None = None


class GroundListResponse(StrictModel):
    grounds: list[GroundItem]
    count: int = Field(..., ge=0)
    generatedAtUtc: datetime


class GroundMutationResponse(StrictModel):
    ground: GroundItem
    nearbyStationsBound: int = Field(..., ge=0)
    message: str


class HealthResponse(StrictModel):
    status: Literal["ok", "degraded"]
    version: str
    region: str
    storageBackend: Literal["inmemory", "dynamodb"]
    dynamodbReachable: bool
    lastIngestUtc: datetime | None = None
    checkedAtUtc: datetime


class StationInfo(StrictModel):
    stationId: str
    name: str | None = None
    provider: str
    owner: str | None = None
    lat: float = Field(..., ge=-90.0, le=90.0)
    lon: float = Field(..., ge=-180.0, le=180.0)
    distanceKm: float = Field(..., ge=0.0)
    isMonitor: bool
    isMobile: bool = False
    freshnessTier: FreshnessTier
    observedAtUtc: datetime | None = None
    ingestedAtUtc: datetime | None = None
    ageMins: float | None = Field(default=None, ge=0.0)
    latestReadings: PollutantReadings | None = None
    sourceAttribution: SourceAttribution | None = None


class GroundStationsResponse(StrictModel):
    groundId: str
    radiusKm: float = Field(..., gt=0.0, le=50.0)
    stations: list[StationInfo]
    count: int = Field(..., ge=0)
    generatedAtUtc: datetime


class LatestObservationResponse(StrictModel):
    groundId: str
    estimatedPm25: float | None = Field(default=None, ge=0.0)
    units: Literal["ug/m3"] = "ug/m3"
    sourceType: SourceType
    confidenceScore: int = Field(..., ge=0, le=100)
    confidenceBand: ConfidenceBand
    freshnessTier: FreshnessTier
    indicativeCpcbBand: IndicativeCpcbBand
    observedAtUtc: datetime | None = None
    ingestedAtUtc: datetime | None = None
    lastReportedAgo: str
    readings: PollutantReadings
    contributors: list[ContributorStation]
    disclosures: list[str]
    sourceAttributions: list[SourceAttribution]
    simulation: SimulationState


class ObservationHistoryPoint(StrictModel):
    stationId: str
    stationName: str | None = None
    provider: str
    observedAtUtc: datetime
    ingestedAtUtc: datetime
    pm25: float | None = Field(default=None, ge=0.0)
    pm10: float | None = Field(default=None, ge=0.0)
    no2: float | None = Field(default=None, ge=0.0)
    so2: float | None = Field(default=None, ge=0.0)
    co: float | None = Field(default=None, ge=0.0)
    o3: float | None = Field(default=None, ge=0.0)
    units: Literal["ug/m3"] = "ug/m3"
    anomalyFlags: list[str] = Field(default_factory=list)


class ObservationHistoryResponse(StrictModel):
    groundId: str
    hours: int = Field(..., ge=1, le=720)
    points: list[ObservationHistoryPoint]
    count: int = Field(..., ge=0)
    hasRealHistory: bool
    message: str
    sourceAttributions: list[SourceAttribution]


class HourlyForecastPoint(StrictModel):
    targetHourUtc: datetime
    pm25: float | None = Field(default=None, ge=0.0)
    pm10: float | None = Field(default=None, ge=0.0)
    no2: float | None = Field(default=None, ge=0.0)
    so2: float | None = Field(default=None, ge=0.0)
    co: float | None = Field(default=None, ge=0.0)
    o3: float | None = Field(default=None, ge=0.0)
    units: Literal["ug/m3"] = "ug/m3"
    sourceType: Literal[SourceType.MODEL_FORECAST] = SourceType.MODEL_FORECAST
    modelName: str = "CAMS_GLOBAL"
    modelResKm: int = 45
    modelRunUtc: datetime | None = None
    indicativeCpcbBand: IndicativeCpcbBand | None = None


class PracticeSlot(StrictModel):
    slotStartUtc: datetime
    slotEndUtc: datetime
    durationHrs: int = Field(..., ge=1, le=6)
    meanPm25: float | None = Field(default=None, ge=0.0)
    maxPm25: float | None = Field(default=None, ge=0.0)
    indicativeCpcbBand: IndicativeCpcbBand
    verdict: VerdictCode
    verdictLabel: str
    rank: int = Field(..., ge=1)
    sourceType: Literal[SourceType.MODEL_FORECAST] = SourceType.MODEL_FORECAST
    note: str


class ForecastWindowsResponse(StrictModel):
    groundId: str
    hours: int = Field(..., ge=1, le=120)
    slotLengthHrs: int = Field(..., ge=1, le=6)
    sourceType: SourceType
    modelName: str = "CAMS_GLOBAL"
    modelResKm: int = 45
    modelNotice: str = MODEL_GRID_NOTICE
    hourly: list[HourlyForecastPoint]
    rankedSlots: list[PracticeSlot]
    sourceAttribution: SourceAttribution | None = None


class ConfidenceDetailResponse(StrictModel):
    groundId: str
    confidenceScore: int = Field(..., ge=0, le=100)
    confidenceBand: ConfidenceBand
    freshnessTier: FreshnessTier
    sourceType: SourceType
    observedAtUtc: datetime | None = None
    ingestedAtUtc: datetime | None = None
    breakdown: ConfidenceBreakdown
    disagreementFlag: bool
    disclosures: list[str]
    contributors: list[ContributorStation]
    simulation: SimulationState


class CompareGroundEntry(StrictModel):
    groundId: str
    groundName: str
    city: str
    estimatedPm25: float | None = Field(default=None, ge=0.0)
    units: Literal["ug/m3"] = "ug/m3"
    confidenceScore: int = Field(..., ge=0, le=100)
    confidenceBand: ConfidenceBand
    freshnessTier: FreshnessTier
    sourceType: SourceType
    indicativeCpcbBand: IndicativeCpcbBand
    observedAtUtc: datetime | None = None
    ingestedAtUtc: datetime | None = None
    lastReportedAgo: str
    reason: str
    breakdown: ConfidenceBreakdown
    disagreementFlag: bool
    disclosures: list[str]
    contributors: list[ContributorStation]


class CompareResponse(StrictModel):
    grounds: list[CompareGroundEntry]
    winnerGroundId: str | None = None
    verdict: VerdictCode
    verdictLabel: str
    summaryReason: str
    missingDataDisclosures: list[str]
    cpcbNote: str = CPCB_METHODOLOGY_NOTE
    simulation: SimulationState
    generatedAtUtc: datetime


class RecommendationResponse(StrictModel):
    groundIds: list[str]
    winnerGroundId: str | None = None
    verdict: VerdictCode
    verdictLabel: str
    summaryReason: str
    windowStartUtc: datetime | None = None
    durationHrs: int = Field(..., ge=1, le=6)
    groundsEvaluated: list[CompareGroundEntry]
    missingDataDisclosures: list[str]
    cpcbMethodologyNote: str = CPCB_METHODOLOGY_NOTE
    simulation: SimulationState
    generatedAtUtc: datetime


class IngestionRunRecord(StrictModel):
    runId: str
    provider: str
    status: Literal["ok", "partial", "failed"]
    startedAtUtc: datetime
    completedAtUtc: datetime | None = None
    stationsPolled: int = Field(..., ge=0)
    recordsWritten: int = Field(..., ge=0)
    duplicatesSkipped: int = Field(..., ge=0)
    httpErrors: int = Field(..., ge=0)
    durationMs: int = Field(..., ge=0)
    errorSummary: str | None = None


class ProviderHealthSummary(StrictModel):
    providerId: str
    displayName: str
    attributionText: str
    termsUrl: str | None = None
    lastOkUtc: datetime | None = None
    lastErrorUtc: datetime | None = None


class AdminIngestionStatusResponse(StrictModel):
    runs: list[IngestionRunRecord]
    providers: list[ProviderHealthSummary]
    totalRunsReturned: int = Field(..., ge=0)
    checkedAtUtc: datetime
