"""Typed inputs and outputs of the scoring engine.

Output field names match ``backend/api/schemas.py`` so results can be passed to
the API models directly. Enum values match too, but are redefined here because
``backend.core`` must not import the API, AWS or HTTP layers.
"""

from __future__ import annotations

from datetime import UTC, datetime
from enum import Enum
from typing import Annotated, Literal

from pydantic import AfterValidator, BaseModel, ConfigDict, Field


def _as_utc(value: datetime) -> datetime:
    """Treat naive datetimes as UTC and convert the rest to UTC."""
    if value.tzinfo is None:
        return value.replace(tzinfo=UTC)
    return value.astimezone(UTC)


UtcDatetime = Annotated[datetime, AfterValidator(_as_utc)]
Concentration = Annotated[float, Field(ge=0.0)]


class CoreModel(BaseModel):
    """Immutable base model that rejects NaN and infinity."""

    model_config = ConfigDict(allow_inf_nan=False, frozen=True)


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


class Pollutants(CoreModel):
    """Concentrations in ug/m3. ``None`` means not reported."""

    pm25: Concentration | None = None
    pm10: Concentration | None = None
    no2: Concentration | None = None
    so2: Concentration | None = None
    co: Concentration | None = None
    o3: Concentration | None = None


class StationReading(Pollutants):
    """Latest reading of one ground station, with its distance to a ground."""

    stationId: str
    stationName: str | None = None
    provider: str = "openaq"
    owner: str | None = None
    distanceKm: float = Field(..., ge=0.0)
    isMonitor: bool
    isMobile: bool = False
    isVerified: bool = True
    observedAtUtc: UtcDatetime | None = None
    ingestedAtUtc: UtcDatetime | None = None


class ModelReading(Pollutants):
    """Open-Meteo CAMS value used only when no station evidence is usable."""

    observedAtUtc: UtcDatetime
    ingestedAtUtc: UtcDatetime | None = None


class ForecastHour(CoreModel):
    targetHourUtc: UtcDatetime
    pm25: Concentration | None = None


class IndicativeBand(CoreModel):
    band: str
    aqiRange: str


class ConfidenceBreakdown(CoreModel):
    proximity: float = Field(..., ge=0.0, le=35.0)
    freshness: float = Field(..., ge=0.0, le=35.0)
    completeness: float = Field(..., ge=0.0, le=15.0)
    reliability: float = Field(..., ge=0.0, le=15.0)
    disagreementPenalty: float = Field(..., ge=-15.0, le=0.0)
    activeCaps: list[str] = Field(default_factory=list)


class ConfidenceResult(CoreModel):
    confidenceScore: int = Field(..., ge=0, le=100)
    confidenceBand: ConfidenceBand
    breakdown: ConfidenceBreakdown


class Contributor(CoreModel):
    stationId: str
    stationName: str | None = None
    provider: str
    owner: str | None = None
    distanceKm: float
    ageMins: float | None = None
    pm25: float | None = None
    weightShare: float = Field(..., ge=0.0, le=1.0)
    status: FreshnessTier
    isMonitor: bool
    observedAtUtc: datetime | None = None
    ingestedAtUtc: datetime | None = None
    simulatedStale: bool = False


class GroundEvaluation(CoreModel):
    """Complete evidence assessment of one ground."""

    groundId: str
    estimatedPm25: float | None = None
    units: Literal["ug/m3"] = "ug/m3"
    confidenceScore: int = Field(..., ge=0, le=100)
    confidenceBand: ConfidenceBand
    freshnessTier: FreshnessTier
    sourceType: SourceType
    indicativeCpcbBand: IndicativeBand
    observedAtUtc: datetime | None = None
    ingestedAtUtc: datetime | None = None
    lastReportedAgo: str
    nearestStationDistanceKm: float | None = None
    reason: str
    breakdown: ConfidenceBreakdown
    disagreementFlag: bool
    disclosures: list[str]
    contributors: list[Contributor]
    readings: Pollutants
    verdict: VerdictCode
    verdictLabel: str


class ComparisonResult(CoreModel):
    winnerGroundId: str | None = None
    verdict: VerdictCode
    verdictLabel: str
    summaryReason: str
    missingDataDisclosures: list[str]


class PracticeSlot(CoreModel):
    slotStartUtc: datetime
    slotEndUtc: datetime
    durationHrs: int
    meanPm25: float
    maxPm25: float
    indicativeCpcbBand: IndicativeBand
    verdict: VerdictCode
    verdictLabel: str
    rank: int = Field(..., ge=1)
    sourceType: Literal[SourceType.MODEL_FORECAST] = SourceType.MODEL_FORECAST
    note: str
