import { Link } from "react-router-dom";
import { Award, CalendarClock, Clock, Compass, MapPin } from "lucide-react";
import type { CompareGroundEntry, VerdictCode } from "../../types/api";
import type { GroundWindowsEntry } from "../../hooks/useGroundWindowsMap";
import {
  formatAgeMinutes,
  formatDistanceKm,
  formatIstDateTime,
  formatIstTimeRange,
  formatPm25,
  formatWeightPercent,
} from "../../lib/format";
import { describeObservationTimestamp } from "../../lib/freshness";
import { ConfidenceBadge } from "../common/ConfidenceBadge";
import { CpcbBandBadge } from "../common/CpcbBandBadge";
import { FreshnessBadge } from "../common/FreshnessBadge";
import { SourceTypeBadge } from "../common/SourceTypeBadge";
import { FactorBreakdownBars } from "./FactorBreakdownBars";

interface ComparisonColumnProps {
  entry: CompareGroundEntry;
  isWinner: boolean;
  verdict?: VerdictCode;
  windowsEntry?: GroundWindowsEntry;
  auditLinkQuery: string;
}

export function ComparisonColumn({
  entry,
  isWinner,
  verdict,
  windowsEntry,
  auditLinkQuery,
}: ComparisonColumnProps) {
  // Choose nearest active (non-simulated-stale, scored) contributor first so
  // station-level stale simulations immediately reflect the active monitor distance.
  const activeContributors = entry.contributors.filter(
    (c) => !c.simulatedStale && c.weightShare > 0,
  );
  const nonStaleContributors = entry.contributors.filter(
    (c) => !c.simulatedStale,
  );
  const nearestPool =
    activeContributors.length > 0
      ? activeContributors
      : nonStaleContributors.length > 0
        ? nonStaleContributors
        : entry.contributors;
  const nearestContributor =
    nearestPool.length > 0
      ? nearestPool.reduce((closest, candidate) =>
          candidate.distanceKm < closest.distanceKm ? candidate : closest,
        )
      : null;
  const bestSlot = windowsEntry?.data?.rankedSlots?.[0] ?? null;
  const timestampInfo = describeObservationTimestamp({
    sourceType: entry.sourceType,
    observedAtUtc: entry.observedAtUtc,
    lastReportedAgo: entry.lastReportedAgo,
  });

  return (
    <article
      className={`flex flex-col justify-between rounded-xl border bg-surface p-5 shadow-[0_1px_2px_rgba(20,58,47,0.04)] ${
        isWinner
          ? "border-forest-700 ring-1 ring-forest-700/35"
          : "border-stone-border"
      }`}
    >
      <div className="space-y-4">
        {/* Header */}
        <div className="space-y-2 border-b border-stone-border pb-3.5">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div className="min-w-0">
              <h3 className="font-display text-base font-bold text-ink-900">
                {entry.groundName}
              </h3>
              <p className="text-xs text-ink-500">
                {entry.city} ·{" "}
                <span className="font-mono text-[11px]">{entry.groundId}</span>
              </p>
            </div>
            {isWinner &&
              (verdict === "CAUTION" ? (
                <span className="inline-flex items-center gap-1 rounded-md border border-amber-300 bg-amber-50 px-2.5 py-0.5 text-xs font-semibold text-amber-900">
                  <Award className="h-3.5 w-3.5" aria-hidden="true" />
                  Leading (Caution)
                </span>
              ) : (
                <span className="inline-flex items-center gap-1 rounded-md border border-sage-200 bg-sage-100 px-2.5 py-0.5 text-xs font-semibold text-forest-900">
                  <Award className="h-3.5 w-3.5" aria-hidden="true" />
                  More Favourable
                </span>
              ))}
          </div>
          <p className="text-xs leading-relaxed text-ink-600">{entry.reason}</p>
        </div>

        {/* Axis 1: PM2.5 Concentration & Indicative CPCB */}
        <div className="rounded-lg border border-stone-border bg-canvas/75 p-3.5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-semibold uppercase tracking-wide text-ink-500">
              Estimated PM2.5
            </span>
            <SourceTypeBadge sourceType={entry.sourceType} />
          </div>
          <p className="font-mono mt-1.5 text-2xl font-semibold tracking-tight text-ink-900 tabular-nums">
            {formatPm25(entry.estimatedPm25)}
          </p>
          <div className="mt-2">
            <CpcbBandBadge cpcb={entry.indicativeCpcbBand} showRange />
          </div>
        </div>

        {/* Axis 2: Data Confidence & Factor Breakdown Bars */}
        <div className="space-y-3 rounded-lg border border-stone-border bg-surface p-3.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-[11px] font-semibold uppercase tracking-wide text-ink-500">
              Data Confidence
            </span>
            <ConfidenceBadge
              band={entry.confidenceBand}
              score={entry.confidenceScore}
            />
          </div>
          <FactorBreakdownBars
            breakdown={entry.breakdown}
            disagreementFlag={entry.disagreementFlag}
          />
        </div>

        {/* Station Distance & Freshness */}
        <div className="space-y-2 rounded-lg border border-stone-border/75 bg-surface-muted/45 p-3 text-xs">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1 font-medium text-ink-700">
              <MapPin className="h-3.5 w-3.5 text-forest-700" aria-hidden="true" />
              Nearest Station:
            </span>
            <span className="font-mono font-semibold text-ink-900 tabular-nums">
              {nearestContributor
                ? formatDistanceKm(nearestContributor.distanceKm)
                : "No station linked"}
            </span>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="font-medium text-ink-700">
              {entry.sourceType === "ground_station"
                ? "Station Freshness:"
                : "Evidence Status:"}
            </span>
            <FreshnessBadge
              tier={entry.freshnessTier}
              sourceType={entry.sourceType}
              observedAtUtc={entry.observedAtUtc}
            />
          </div>

          <div className="flex flex-wrap items-center justify-between gap-1 text-ink-600">
            <span className="inline-flex items-center gap-1">
              <Clock className="h-3 w-3 text-ink-500" aria-hidden="true" />
              {timestampInfo.timestampLabel}:
            </span>
            <span className="font-mono text-[11px] text-ink-900 tabular-nums">
              {timestampInfo.formattedTimestamp}
            </span>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-1 text-[11px] text-ink-500">
            <span>Ingested:</span>
            <span className="font-mono tabular-nums">
              {formatIstDateTime(entry.ingestedAtUtc)}
            </span>
          </div>

          {timestampInfo.provenanceNote && (
            <p className="pt-0.5 text-[11px] leading-snug text-ink-600">
              {timestampInfo.provenanceNote}
            </p>
          )}
        </div>

        {/* Forecast Slot Comparison */}
        <div className="rounded-lg border border-sky-border bg-sky-tint/45 p-3 text-xs">
          <div className="flex flex-wrap items-center justify-between gap-1.5">
            <span className="inline-flex items-center gap-1 font-semibold text-ink-900">
              <CalendarClock
                className="h-3.5 w-3.5 text-sky-accent"
                aria-hidden="true"
              />
              Best 2-Hr Forecast
            </span>
            <SourceTypeBadge
              sourceType={
                windowsEntry?.data?.sourceType ??
                (windowsEntry?.loading ? "model_forecast" : "unavailable")
              }
            />
          </div>
          {windowsEntry?.loading ? (
            <p className="mt-1.5 text-ink-500">Loading CAMS forecast...</p>
          ) : bestSlot ? (
            <div className="mt-1.5 space-y-1.5">
              <p className="font-mono font-semibold text-ink-900 tabular-nums">
                {formatIstTimeRange(bestSlot.slotStartUtc, bestSlot.slotEndUtc)}
              </p>
              <div className="flex flex-wrap items-center gap-2 text-ink-700 tabular-nums">
                <span>
                  Mean PM2.5:{" "}
                  <strong className="font-mono">
                    {formatPm25(bestSlot.meanPm25)}
                  </strong>
                </span>
                <CpcbBandBadge cpcb={bestSlot.indicativeCpcbBand} />
              </div>
            </div>
          ) : (
            <p className="mt-1.5 text-ink-600">
              No CAMS forecast slots stored yet.
            </p>
          )}
        </div>

        {/* Contributor Stations Summary */}
        {entry.contributors.length > 0 && (
          <div className="space-y-1.5">
            <p className="text-[11px] font-semibold uppercase tracking-wide text-ink-500">
              Contributing Stations ({entry.contributors.length})
            </p>
            <div className="space-y-1">
              {entry.contributors.map((c) => (
                <div
                  key={c.stationId}
                  className="flex flex-wrap items-center justify-between gap-1 rounded border border-stone-border/75 bg-canvas/70 px-2.5 py-1.5 text-[11px] text-ink-700"
                >
                  <span className="font-medium">
                    {c.stationName || c.stationId}
                    {c.simulatedStale ? " (Simulated Stale)" : ""}
                  </span>
                  <span className="font-mono text-ink-600 tabular-nums">
                    {formatDistanceKm(c.distanceKm)} ·{" "}
                    {formatAgeMinutes(c.ageMins)} ·{" "}
                    {formatWeightPercent(c.weightShare)} wt
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Ground Disclosures */}
        {entry.disclosures.length > 0 && (
          <ul className="space-y-1 rounded-lg border border-stone-border bg-canvas/70 p-2.5 text-[11px] text-ink-600">
            {entry.disclosures.map((d, idx) => (
              <li key={`${entry.groundId}-disc-${idx}`}>• {d}</li>
            ))}
          </ul>
        )}
      </div>

      <div className="mt-4 border-t border-stone-border pt-3">
        <Link
          to={`/recommendations?${auditLinkQuery}`}
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-sky-accent hover:underline"
        >
          <Compass className="h-3.5 w-3.5" aria-hidden="true" />
          Open Full Recommendation Audit Trail
        </Link>
      </div>
    </article>
  );
}
