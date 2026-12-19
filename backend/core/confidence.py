"""Data-confidence scoring and the weighted PM2.5 estimate.

Confidence describes how much evidence backs an estimate. It never uses how
polluted the air is, and never uses the normalised station weights.
"""

from __future__ import annotations

import math
from collections.abc import Collection, Sequence
from dataclasses import dataclass
from datetime import datetime
from itertools import pairwise

from backend.core import config
from backend.core.cpcb_bands import is_elevated, pm25_band
from backend.core.freshness import (
    age_minutes,
    format_age,
    freshness_tier,
    simulated_offset,
)
from backend.core.models import (
    ConfidenceBand,
    ConfidenceBreakdown,
    ConfidenceResult,
    Contributor,
    GroundEvaluation,
    ModelReading,
    Pollutants,
    SourceType,
    StationReading,
    VerdictCode,
)

VERDICT_LABELS: dict[VerdictCode, str] = {
    VerdictCode.MORE_FAVOURABLE: "More favourable based on available evidence",
    VerdictCode.CAUTION: "Caution: additional verification recommended",
    VerdictCode.INSUFFICIENT: "Insufficient reliable data",
}

CAP_CODE_MISSING_TIMESTAMP = "MISSING_OBSERVED_AT"
CAP_CODE_MISSING_PM = "MISSING_PM25_AND_PM10"
CAP_CODE_EXPIRED = "NEAREST_OBSERVATION_EXPIRED"
CAP_CODE_MODEL = "MODEL_FALLBACK_ONLY"
CAP_CODE_NO_DATA = "NO_OBSERVATIONS_AVAILABLE"


@dataclass(frozen=True)
class AgedStation:
    """A station reading with the age used for scoring."""

    reading: StationReading
    age_min: float | None
    simulated: bool = False

    @property
    def has_pm(self) -> bool:
        return self.reading.pm25 is not None or self.reading.pm10 is not None

    @property
    def is_current(self) -> bool:
        return self.age_min is not None and self.age_min <= config.STALE_MAX_MIN


def _round_half_up(value: float, digits: int = 0) -> float:
    factor = 10**digits
    return math.floor(value * factor + 0.5 + 1e-9) / factor


def _interpolate(value: float, curve: Sequence[tuple[float, float]]) -> float:
    """Piecewise-linear lookup: flat before the first point, zero after the last."""
    if value <= curve[0][0]:
        return curve[0][1]
    for (x0, y0), (x1, y1) in pairwise(curve):
        if value <= x1:
            return y0 + (y1 - y0) * (value - x0) / (x1 - x0)
    return 0.0


def proximity_points(distance_km: float) -> float:
    return config.PROXIMITY_MAX * _interpolate(distance_km, config.PROXIMITY_CURVE_KM)


def freshness_points(age_min: float | None) -> float:
    if age_min is None:
        return 0.0
    return config.FRESHNESS_MAX * _interpolate(age_min, config.FRESHNESS_CURVE_MIN)


def completeness_points(values: Pollutants) -> float:
    points = 0.0
    if values.pm25 is not None:
        points += config.PM25_POINTS
    if values.pm10 is not None:
        points += config.PM10_POINTS
    gases = (values.no2, values.so2, values.co, values.o3)
    points += config.GAS_POINTS * sum(gas is not None for gas in gases)
    return min(config.COMPLETENESS_MAX, points)


def reliability_points(station: StationReading) -> float:
    if not station.isVerified or station.isMobile:
        return config.RELIABILITY_UNVERIFIED
    if station.isMonitor:
        return config.RELIABILITY_REFERENCE
    return config.RELIABILITY_NON_REFERENCE


def disagreement_penalty(stations: Sequence[AgedStation]) -> float:
    """Return 0 to -15 when nearby, recent stations report different PM2.5."""
    values = [
        s.reading.pm25
        for s in stations
        if s.reading.pm25 is not None
        and s.age_min is not None
        and s.age_min <= config.DISAGREEMENT_MAX_AGE_MIN
        and s.reading.distanceKm <= config.DISAGREEMENT_MAX_DISTANCE_KM
    ]
    if len(values) < 2:
        return 0.0
    spread = max(values) - min(values)
    mean = sum(values) / len(values)
    relative = spread / max(mean, config.DISAGREEMENT_MEAN_FLOOR)
    threshold = config.DISAGREEMENT_MIN_RELATIVE
    if spread <= config.DISAGREEMENT_MIN_SPREAD or relative <= threshold:
        return 0.0
    scaled = config.DISAGREEMENT_MAX * (relative - threshold) / (1 - threshold)
    return -min(config.DISAGREEMENT_MAX, scaled)


def confidence_band(score: int) -> ConfidenceBand:
    if score >= config.HIGH_MIN:
        return ConfidenceBand.HIGH
    if score >= config.MEDIUM_MIN:
        return ConfidenceBand.MEDIUM
    if score >= config.LOW_MIN:
        return ConfidenceBand.LOW
    return ConfidenceBand.INSUFFICIENT


def _finalise(
    proximity: float,
    freshness: float,
    completeness: float,
    reliability: float,
    penalty: float,
    caps: dict[str, int],
) -> ConfidenceResult:
    total = proximity + freshness + completeness + reliability + penalty
    score = int(_round_half_up(min(100.0, max(0.0, total))))
    score = min([score, *caps.values()])
    band = confidence_band(score)
    # README labels both of these caps INSUFFICIENT, including a score of exactly 25.
    if CAP_CODE_MISSING_PM in caps or CAP_CODE_MISSING_TIMESTAMP in caps:
        band = ConfidenceBand.INSUFFICIENT
    return ConfidenceResult(
        confidenceScore=score,
        confidenceBand=band,
        breakdown=ConfidenceBreakdown(
            proximity=_round_half_up(proximity, 2),
            freshness=_round_half_up(freshness, 2),
            completeness=_round_half_up(completeness, 2),
            reliability=_round_half_up(reliability, 2),
            disagreementPenalty=-_round_half_up(-penalty, 2) if penalty else 0.0,
            activeCaps=list(caps),
        ),
    )


def select_primary(stations: Sequence[AgedStation]) -> AgedStation | None:
    """Pick the nearest station from the best available class of evidence."""

    def evidence_class(station: AgedStation) -> int:
        if station.is_current and station.reading.pm25 is not None:
            return 0
        if station.is_current and station.has_pm:
            return 1
        if station.age_min is not None and station.has_pm:
            return 2
        if station.has_pm:
            return 3
        return 4

    if not stations:
        return None
    return min(stations, key=lambda s: (evidence_class(s), s.reading.distanceKm))


def score_stations(stations: Sequence[AgedStation]) -> ConfidenceResult:
    """Score station evidence from 0 to 100, including the hard caps."""
    primary = select_primary(stations)
    if primary is None:
        return _finalise(0.0, 0.0, 0.0, 0.0, 0.0, {CAP_CODE_NO_DATA: 0})
    caps: dict[str, int] = {}
    if primary.age_min is None:
        caps[CAP_CODE_MISSING_TIMESTAMP] = config.CAP_MISSING_TIMESTAMP
    elif not primary.is_current:
        caps[CAP_CODE_EXPIRED] = config.CAP_EXPIRED
    if not primary.has_pm:
        caps[CAP_CODE_MISSING_PM] = config.CAP_MISSING_PM
    return _finalise(
        proximity_points(primary.reading.distanceKm),
        freshness_points(primary.age_min),
        completeness_points(primary.reading),
        reliability_points(primary.reading),
        disagreement_penalty(stations),
        caps,
    )


def score_model_fallback(model: ModelReading, age_min: float | None) -> ConfidenceResult:
    """Score a CAMS grid value, which has no station proximity."""
    caps = {CAP_CODE_MODEL: config.CAP_MODEL_FALLBACK}
    if model.pm25 is None and model.pm10 is None:
        caps[CAP_CODE_MISSING_PM] = config.CAP_MISSING_PM
    return _finalise(
        0.0,
        freshness_points(age_min),
        completeness_points(model),
        config.RELIABILITY_MODEL,
        0.0,
        caps,
    )


def weighted_pm25(stations: Sequence[AgedStation]) -> tuple[float | None, dict[str, float]]:
    """Return the weighted PM2.5 estimate and each station's share of it."""
    weights: dict[str, float] = {}
    total = 0.0
    for station in stations:
        if not station.is_current or station.reading.pm25 is None:
            continue
        station_id = station.reading.stationId
        if station_id in weights:
            raise ValueError(f"Duplicate stationId in readings: {station_id}")
        distance = station.reading.distanceKm + config.WEIGHT_DISTANCE_OFFSET_KM
        weight = math.exp(-station.age_min / config.WEIGHT_AGE_DECAY_MIN) / distance**2
        weights[station_id] = weight
        total += weight * station.reading.pm25
    weight_sum = sum(weights.values())
    if weight_sum == 0:
        return None, {}
    return total / weight_sum, {key: value / weight_sum for key, value in weights.items()}


def _ground_verdict(
    result: ConfidenceResult, pm25: float | None, has_usable_source: bool
) -> VerdictCode:
    if result.confidenceBand is ConfidenceBand.INSUFFICIENT or not has_usable_source:
        return VerdictCode.INSUFFICIENT
    if (
        pm25 is None
        or result.confidenceScore < config.WINNER_MIN_CONFIDENCE
        or result.breakdown.activeCaps
        or abs(result.breakdown.disagreementPenalty) > config.DISAGREEMENT_FLAG_POINTS
        or is_elevated(pm25_band(pm25))
    ):
        return VerdictCode.CAUTION
    return VerdictCode.MORE_FAVOURABLE


def _pollutants(source: Pollutants) -> Pollutants:
    return Pollutants(**{name: getattr(source, name) for name in Pollutants.model_fields})


def _missing_pm_names(source: Pollutants) -> list[str]:
    labels = {"pm25": "PM2.5", "pm10": "PM10"}
    return [label for name, label in labels.items() if getattr(source, name) is None]


def evaluate_ground(
    ground_id: str,
    stations: Sequence[StationReading],
    now: datetime,
    fallback: ModelReading | None = None,
    stale_station_ids: Collection[str] = (),
    age_offset_mins: int = 0,
) -> GroundEvaluation:
    """Assess one ground from its nearby stations, or the model if none is usable.

    Pass one latest reading per station. Nothing passed in is modified, so the
    stale simulation never touches stored data.
    """
    aged: list[AgedStation] = []
    for reading in stations:
        if reading.distanceKm > config.MAX_STATION_DISTANCE_KM:
            continue
        age = age_minutes(reading.observedAtUtc, now)
        offset = simulated_offset(reading.stationId, stale_station_ids, age_offset_mins)
        aged.append(AgedStation(reading, None if age is None else age + offset, offset > 0))
    aged.sort(key=lambda s: s.reading.distanceKm)

    primary = select_primary(aged)
    station_usable = primary is not None and primary.is_current and primary.has_pm
    use_model = not station_usable and fallback is not None
    disclosures = _station_disclosures(primary)

    source: StationReading | ModelReading | None
    if use_model:
        source, source_type = fallback, SourceType.MODEL_FALLBACK
        age = age_minutes(fallback.observedAtUtc, now)
        result = score_model_fallback(fallback, age)
        estimate, shares = fallback.pm25, {}
        reason = "No nearby station has a usable recent reading, so a ~45 km model value is shown."
        disclosures.append(
            "Showing an Open-Meteo CAMS model value (~45 km grid), not a ground station."
        )
    else:
        source = primary.reading if primary else None
        source_type = SourceType.GROUND_STATION if primary else SourceType.UNAVAILABLE
        age = primary.age_min if primary else None
        result = score_stations(aged)
        estimate, shares = weighted_pm25(aged)
        reason = _station_reason(primary)

    if source is not None and (missing := _missing_pm_names(source)):
        disclosures.append(f"Not reported: {', '.join(missing)}.")
    disagreement = result.breakdown.disagreementPenalty < 0
    if disagreement:
        disclosures.append("Nearby stations report noticeably different PM2.5 values.")
    if any(s.simulated for s in aged):
        disclosures.append(
            "Simulation active: station ages are adjusted, stored data is unchanged."
        )

    estimate = None if estimate is None else _round_half_up(estimate, 1)
    verdict = _ground_verdict(result, estimate, use_model or station_usable)
    return GroundEvaluation(
        groundId=ground_id,
        estimatedPm25=estimate,
        confidenceScore=result.confidenceScore,
        confidenceBand=result.confidenceBand,
        freshnessTier=freshness_tier(age),
        sourceType=source_type,
        indicativeCpcbBand=pm25_band(estimate),
        observedAtUtc=source.observedAtUtc if source else None,
        ingestedAtUtc=source.ingestedAtUtc if source else None,
        lastReportedAgo=format_age(age) if source else "No data",
        nearestStationDistanceKm=aged[0].reading.distanceKm if aged else None,
        reason=reason,
        breakdown=result.breakdown,
        disagreementFlag=disagreement,
        disclosures=disclosures,
        contributors=[_contributor(s, shares) for s in aged],
        readings=_pollutants(source) if source else Pollutants(),
        verdict=verdict,
        verdictLabel=VERDICT_LABELS[verdict],
    )


def _station_disclosures(primary: AgedStation | None) -> list[str]:
    if primary is None:
        return [f"No monitoring station within {config.MAX_STATION_DISTANCE_KM:.0f} km."]
    if primary.age_min is None:
        return ["The station reading has no usable observation time."]
    if not primary.is_current:
        return [f"The latest station reading is too old to use ({format_age(primary.age_min)})."]
    return []


def _station_reason(primary: AgedStation | None) -> str:
    if primary is None:
        return "No station or model data is available for this ground."
    kind = "reference monitor" if primary.reading.isMonitor else "sensor"
    where = f"The {kind} used for scoring is {primary.reading.distanceKm:.1f} km away"
    if primary.age_min is None:
        return f"{where}, but its reading time is unknown."
    return f"{where} and last reported {format_age(primary.age_min).lower()}."


def _contributor(station: AgedStation, shares: dict[str, float]) -> Contributor:
    reading = station.reading
    return Contributor(
        stationId=reading.stationId,
        stationName=reading.stationName,
        provider=reading.provider,
        owner=reading.owner,
        distanceKm=_round_half_up(reading.distanceKm, 2),
        ageMins=None if station.age_min is None else _round_half_up(station.age_min, 1),
        pm25=reading.pm25,
        weightShare=min(1.0, _round_half_up(shares.get(reading.stationId, 0.0), 4)),
        status=freshness_tier(station.age_min),
        isMonitor=reading.isMonitor,
        observedAtUtc=reading.observedAtUtc,
        ingestedAtUtc=reading.ingestedAtUtc,
        simulatedStale=station.simulated,
    )
