"""Fair comparison of grounds, guarding against stale-but-cleaner readings."""

from __future__ import annotations

from collections.abc import Sequence

from backend.core import config
from backend.core.confidence import VERDICT_LABELS
from backend.core.cpcb_bands import is_elevated
from backend.core.models import ComparisonResult, GroundEvaluation, VerdictCode


def _is_usable(ground: GroundEvaluation) -> bool:
    return ground.verdict is not VerdictCode.INSUFFICIENT and ground.estimatedPm25 is not None


def _is_lower(ground: GroundEvaluation, other: GroundEvaluation) -> bool:
    """True when ``ground`` has meaningfully lower PM2.5 than ``other``."""
    delta = other.estimatedPm25 - ground.estimatedPm25
    if delta <= 0:
        return False
    return (
        delta >= config.PM25_MEANINGFUL_DELTA
        or delta / other.estimatedPm25 >= config.PM25_MEANINGFUL_RELATIVE
    )


def _beats(ground: GroundEvaluation, other: GroundEvaluation) -> bool:
    """Apply the README winner rule to one pair of grounds."""
    if ground.confidenceScore < config.WINNER_MIN_CONFIDENCE or ground.breakdown.activeCaps:
        return False
    lead = ground.confidenceScore - other.confidenceScore
    if _is_lower(ground, other):
        return lead > -config.CONFIDENCE_TRAP_GAP
    similar = abs(ground.estimatedPm25 - other.estimatedPm25) < config.PM25_MEANINGFUL_DELTA
    return similar and lead >= config.CONFIDENCE_TIEBREAK_GAP


def _result(
    verdict: VerdictCode, reason: str, disclosures: list[str], winner: str | None = None
) -> ComparisonResult:
    return ComparisonResult(
        winnerGroundId=winner,
        verdict=verdict,
        verdictLabel=VERDICT_LABELS[verdict],
        summaryReason=reason,
        missingDataDisclosures=disclosures,
    )


def compare_grounds(grounds: Sequence[GroundEvaluation]) -> ComparisonResult:
    """Compare grounds already assessed by ``evaluate_ground``.

    ``winnerGroundId`` can be set together with ``CAUTION``: one ground is better
    supported, but its air is Poor or worse, or its stations disagree.

    ``MORE_FAVOURABLE`` is only returned after a real comparison. A single ground
    with usable data gets ``CAUTION``; its own verdict stays on its evaluation.
    """
    if not grounds:
        raise ValueError("At least one ground is required.")
    disclosures = [f"{g.groundId}: {text}" for g in grounds for text in g.disclosures]
    usable = [g for g in grounds if _is_usable(g)]

    if all(g.verdict is VerdictCode.INSUFFICIENT for g in grounds):
        return _result(
            VerdictCode.INSUFFICIENT,
            "There is not enough reliable data for the selected grounds.",
            disclosures,
        )
    if not usable:
        return _result(
            VerdictCode.CAUTION,
            "No PM2.5 reading is available, so these grounds cannot be compared.",
            disclosures,
        )
    if len(grounds) == 1:
        return _result(
            VerdictCode.CAUTION,
            f"Only {usable[0].groundId} was selected, so there is nothing to compare it with.",
            disclosures,
        )
    if len(usable) < len(grounds):
        names = ", ".join(g.groundId for g in grounds if not _is_usable(g))
        return _result(
            VerdictCode.CAUTION,
            f"A fair comparison is not possible: not enough reliable data for {names}.",
            disclosures,
        )

    for ground in usable:
        others = [g for g in usable if g is not ground]
        if all(_beats(ground, o) and not _beats(o, ground) for o in others):
            return _winner_result(ground, disclosures)
    return _result(VerdictCode.CAUTION, _no_winner_reason(usable), disclosures)


def _winner_result(winner: GroundEvaluation, disclosures: list[str]) -> ComparisonResult:
    reason = (
        f"{winner.groundId} compares best on the available evidence: estimated PM2.5 "
        f"{winner.estimatedPm25:g} ug/m3 with confidence {winner.confidenceScore}/100."
    )
    cautions = []
    if is_elevated(winner.indicativeCpcbBand):
        cautions.append(
            f"PM2.5 there is still in the indicative CPCB {winner.indicativeCpcbBand.band} band"
        )
    if abs(winner.breakdown.disagreementPenalty) > config.DISAGREEMENT_FLAG_POINTS:
        cautions.append("its nearby stations disagree")
    if cautions:
        text = f"{reason} However, {' and '.join(cautions)}."
        return _result(VerdictCode.CAUTION, text, disclosures, winner.groundId)
    return _result(VerdictCode.MORE_FAVOURABLE, reason, disclosures, winner.groundId)


def _no_winner_reason(grounds: Sequence[GroundEvaluation]) -> str:
    cleanest = min(grounds, key=lambda g: g.estimatedPm25)
    best_backed = max(grounds, key=lambda g: g.confidenceScore)
    gap = best_backed.confidenceScore - cleanest.confidenceScore
    if gap >= config.CONFIDENCE_TRAP_GAP and _is_lower(cleanest, best_backed):
        return (
            f"{cleanest.groundId} shows lower PM2.5, but its data is much weaker "
            f"({cleanest.confidenceScore}/100 against {best_backed.confidenceScore}/100 "
            f"for {best_backed.groundId}). Verify before choosing it."
        )
    if best_backed.confidenceScore < config.WINNER_MIN_CONFIDENCE:
        return "All of these grounds have low-confidence data, so none is preferred."
    return "The evidence does not clearly favour one ground."
