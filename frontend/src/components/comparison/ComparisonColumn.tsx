import { Link } from "react-router-dom";
import {
  Award,
  CalendarClock,
  Clock,
  Compass,
  MapPin,
} from "lucide-react";
import type { CompareGroundEntry } from "../../types/api";
import type { GroundWindowsEntry } from "../../hooks/useGroundWindowsMap";
import {
  formatAgeMinutes,
  formatDistanceKm,
  formatIstDateTime,
  formatIstTimeRange,
  formatPm25,
  formatWeightPercent,
} from "../../lib/format";
import { ConfidenceBadge } from "../common/ConfidenceBadge";
import { CpcbBandBadge } from "../common/CpcbBandBadge";
import { FreshnessBadge } from "../common/FreshnessBadge";
import { SourceTypeBadge } from "../common/SourceTypeBadge";
import { FactorBreakdownBars } from "./FactorBreakdownBars";

interface ComparisonColumnProps {
  entry: CompareGroundEntry;
  isWinner: boolean;
  windowsEntry?: GroundWindowsEntry;
  auditLinkQuery: string;
}

export function ComparisonColumn({
  entry,
  isWinner,
  windowsEntry,
  auditLinkQuery,
}: ComparisonColumnProps) {
  const nearestContributor = entry.contributors[0] ?? null;
  const bestSlot = windowsEntry?.data?.rankedSlots?.[0] ?? null;

  return (
    <article
      className={`flex flex-col justify-between rounded-xl border bg-white p-5 shadow-xs ${
        isWinner ? "border-emerald-400 ring-1 ring-emerald-300" : "border-slate-200"
      }`}
    >
      <div className="space-y-4">
        {/* Header */}
        <div className="space-y-2 border-b border-slate-100 pb-3.5">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div className="min-w-0">
              <h3 className="text-base font-bold text-slate-900">
                {entry.groundName}
              </h3>
              <p className="text-xs text-slate-500">
                {entry.city} ·{" "}
                <span className="font-mono text-[11px]">{entry.groundId}</span>
              </p>
            </div>
            {isWinner && (
              <span className="inline-flex items-center gap-1 rounded-full border border-emerald-300 bg-emerald-50 px-2.5 py-0.5 text-xs font-semibold text-emerald-800">
                <Award className="h-3.5 w-3.5" aria-hidden="true" />
                More Favourable
              </span>
            )}
          </div>
          <p className="text-xs leading-relaxed text-slate-600">
            {entry.reason}
          </p>
        </div>

        {/* Axis 1: PM2.5 Concentration & Indicative CPCB */}
        <div className="rounded-lg border border-slate-200 bg-slate-50/80 p-3.5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
              Estimated PM2.5
            </span>
            <SourceTypeBadge sourceType={entry.sourceType} />
          </div>
          <p className="mt-1.5 text-2xl font-bold tracking-tight text-slate-900 tabular-nums">
            {formatPm25(entry.estimatedPm25)}
          </p>
          <div className="mt-2">
            <CpcbBandBadge cpcb={entry.indicativeCpcbBand} showRange />
          </div>
        </div>

        {/* Axis 2: Data Confidence & Factor Breakdown Bars */}
        <div className="space-y-3 rounded-lg border border-slate-200 bg-white p-3.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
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
        <div className="space-y-2 rounded-lg border border-slate-100 bg-slate-50/60 p-3 text-xs">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1 font-medium text-slate-700">
              <MapPin className="h-3.5 w-3.5 text-teal-700" aria-hidden="true" />
              Nearest Station:
            </span>
            <span className="font-semibold text-slate-900 tabular-nums">
              {nearestContributor
                ? formatDistanceKm(nearestContributor.distanceKm)
                : "No station linked"}
            </span>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="font-medium text-slate-700">Freshness:</span>
            <FreshnessBadge tier={entry.freshnessTier} />
          </div>

          <div className="flex flex-wrap items-center justify-between gap-1 text-slate-600">
            <span className="inline-flex items-center gap-1">
              <Clock className="h-3 w-3 text-slate-400" aria-hidden="true" />
              Observed:
            </span>
            <span className="tabular-nums text-slate-800">
              {formatIstDateTime(entry.observedAtUtc)} ({entry.lastReportedAgo})
            </span>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-1 text-[11px] text-slate-500">
            <span>Ingested:</span>
            <span className="tabular-nums">
              {formatIstDateTime(entry.ingestedAtUtc)}
            </span>
          </div>
        </div>

        {/* Forecast Slot Comparison */}
        <div className="rounded-lg border border-indigo-100 bg-indigo-50/40 p-3 text-xs">
          <div className="flex flex-wrap items-center justify-between gap-1.5">
            <span className="inline-flex items-center gap-1 font-semibold text-indigo-950">
              <CalendarClock
                className="h-3.5 w-3.5 text-indigo-700"
                aria-hidden="true"
              />
              Best 2-Hr Forecast
            </span>
            <SourceTypeBadge sourceType="model_forecast" />
          </div>
          {windowsEntry?.loading ? (
            <p className="mt-1.5 text-slate-500">Loading CAMS forecast...</p>
          ) : bestSlot ? (
            <div className="mt-1.5 space-y-1">
              <p className="font-semibold text-slate-900 tabular-nums">
                {formatIstTimeRange(bestSlot.slotStartUtc, bestSlot.slotEndUtc)}
              </p>
              <p className="text-slate-700 tabular-nums">
                Mean PM2.5: <strong>{formatPm25(bestSlot.meanPm25)}</strong> ·{" "}
                {bestSlot.indicativeCpcbBand.band}
              </p>
            </div>
          ) : (
            <p className="mt-1.5 text-slate-600">
              No CAMS forecast slots stored yet.
            </p>
          )}
        </div>

        {/* Contributor Stations Summary */}
        {entry.contributors.length > 0 && (
          <div className="space-y-1.5">
            <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
              Contributing Stations ({entry.contributors.length})
            </p>
            <div className="space-y-1">
              {entry.contributors.slice(0, 3).map((c) => (
                <div
                  key={c.stationId}
                  className="flex flex-wrap items-center justify-between gap-1 rounded border border-slate-100 bg-slate-50 px-2.5 py-1.5 text-[11px] text-slate-700"
                >
                  <span className="font-medium">
                    {c.stationName || c.stationId}
                    {c.simulatedStale ? " (Simulated Stale)" : ""}
                  </span>
                  <span className="tabular-nums text-slate-600">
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
          <ul className="space-y-1 rounded-lg border border-slate-200 bg-slate-50 p-2.5 text-[11px] text-slate-600">
            {entry.disclosures.map((d, idx) => (
              <li key={`${entry.groundId}-disc-${idx}`}>• {d}</li>
            ))}
          </ul>
        )}
      </div>

      <div className="mt-4 border-t border-slate-100 pt-3">
        <Link
          to={`/recommendations?${auditLinkQuery}`}
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-sky-700 hover:text-sky-900 hover:underline"
        >
          <Compass className="h-3.5 w-3.5" aria-hidden="true" />
          Open Full Recommendation Audit Trail
        </Link>
      </div>
    </article>
  );
}
