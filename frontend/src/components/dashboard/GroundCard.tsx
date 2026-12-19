import { Link } from "react-router-dom";
import {
  ArrowUpRight,
  CalendarClock,
  Clock,
  Compass,
  GitCompare,
  MapPin,
} from "lucide-react";
import type { GroundItem } from "../../types/api";
import type { GroundWindowsEntry } from "../../hooks/useGroundWindowsMap";
import {
  formatDistanceKm,
  formatIstDateTime,
  formatIstTimeRange,
  formatPm25,
} from "../../lib/format";
import { describeObservationTimestamp } from "../../lib/freshness";
import { ConfidenceBadge } from "../common/ConfidenceBadge";
import { CpcbBandBadge } from "../common/CpcbBandBadge";
import { FreshnessBadge } from "../common/FreshnessBadge";
import { SourceTypeBadge } from "../common/SourceTypeBadge";
import { VerdictBadge } from "../common/VerdictBadge";

interface GroundCardProps {
  ground: GroundItem;
  windowsEntry?: GroundWindowsEntry;
  comparePartnerId?: string;
}

export function GroundCard({
  ground,
  windowsEntry,
  comparePartnerId,
}: GroundCardProps) {
  const snapshot = ground.latestSnapshot;
  const timestampInfo = snapshot
    ? describeObservationTimestamp({
        sourceType: snapshot.sourceType,
        observedAtUtc: snapshot.observedAtUtc,
      })
    : null;
  const bestSlot = windowsEntry?.data?.rankedSlots?.[0] ?? null;

  const compareHref = comparePartnerId
    ? `/compare?groundIds=${encodeURIComponent(ground.groundId)},${encodeURIComponent(comparePartnerId)}`
    : `/compare?groundIds=${encodeURIComponent(ground.groundId)}`;

  return (
    <article className="flex flex-col justify-between rounded-xl border border-stone-border bg-surface p-5 shadow-[0_1px_2px_rgba(20,58,47,0.04)] transition-colors hover:border-sage-600/60">
      <div className="space-y-4">
        {/* Card Header */}
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <h2
              title={ground.name}
              className="font-display truncate text-base font-bold text-ink-900"
            >
              {ground.name}
            </h2>
            <p className="mt-0.5 flex flex-wrap items-center gap-x-2 text-xs text-ink-500">
              <span>{ground.city}</span>
              <span>·</span>
              <span className="capitalize">{ground.surface} surface</span>
              <span>·</span>
              <span className="font-mono text-[11px]">{ground.groundId}</span>
            </p>
          </div>
          {snapshot ? (
            <ConfidenceBadge
              band={snapshot.confidenceBand}
              score={snapshot.confidenceScore}
            />
          ) : (
            <div className="flex flex-col items-end gap-1">
              <ConfidenceBadge band="INSUFFICIENT" />
              <SourceTypeBadge sourceType="unavailable" />
            </div>
          )}
        </div>

        {/* Two Decoupled Axes: Pollution Concentration vs Monitoring Evidence */}
        {snapshot ? (
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            {/* Axis 1: Air Quality Concentration */}
            <div className="rounded-lg border border-stone-border bg-canvas/75 p-3.5">
              <p className="text-[11px] font-semibold uppercase tracking-wide text-ink-500">
                Estimated PM2.5
              </p>
              <p className="font-mono mt-1 text-2xl font-semibold tracking-tight text-ink-900 tabular-nums">
                {formatPm25(snapshot.estimatedPm25)}
              </p>
              <div className="mt-2 flex flex-wrap gap-1.5">
                <CpcbBandBadge cpcb={snapshot.indicativeCpcbBand} />
              </div>
            </div>

            {/* Axis 2: Station Proximity & Observation Freshness */}
            <div className="rounded-lg border border-stone-border bg-canvas/75 p-3.5">
              <p className="text-[11px] font-semibold uppercase tracking-wide text-ink-500">
                Monitoring Evidence
              </p>
              <div className="mt-1.5 flex items-center gap-1.5 text-sm font-semibold text-ink-900 tabular-nums">
                <MapPin
                  className="h-4 w-4 text-forest-700"
                  aria-hidden="true"
                />
                <span>
                  Nearest station:{" "}
                  <span className="font-mono">
                    {formatDistanceKm(snapshot.nearestStationDistanceKm)}
                  </span>
                </span>
              </div>
              <div className="mt-2 flex flex-wrap gap-1.5">
                <FreshnessBadge
                  tier={snapshot.freshnessTier}
                  sourceType={snapshot.sourceType}
                  observedAtUtc={snapshot.observedAtUtc}
                />
                <SourceTypeBadge sourceType={snapshot.sourceType} />
              </div>
            </div>
          </div>
        ) : (
          <div className="rounded-lg border border-dashed border-stone-strong bg-canvas/70 p-4 text-xs text-ink-600">
            No observation snapshot has been ingested for this ground yet.
            Waiting for scheduled OpenAQ / Open-Meteo ingestion.
          </div>
        )}

        {/* Separate Observation / Model Valid Hour vs Ingested Timestamps */}
        {snapshot && timestampInfo && (
          <div className="space-y-1 rounded-lg border border-stone-border/70 bg-surface-muted/45 px-3 py-2 text-xs text-ink-600">
            <div className="flex flex-wrap items-center justify-between gap-1">
              <span className="inline-flex items-center gap-1 font-medium text-ink-700">
                <Clock className="h-3.5 w-3.5 text-ink-500" aria-hidden="true" />
                {timestampInfo.timestampLabel}:
              </span>
              <span className="font-mono text-[11px] text-ink-900 tabular-nums">
                {timestampInfo.formattedTimestamp}
              </span>
            </div>
            <div className="flex flex-wrap items-center justify-between gap-1 text-[11px] text-ink-500">
              <span>Retrieved (Ingested):</span>
              <span className="font-mono tabular-nums">
                {formatIstDateTime(snapshot.ingestedAtUtc)}
              </span>
            </div>
            {timestampInfo.provenanceNote && (
              <p className="pt-0.5 text-[11px] leading-snug text-ink-600">
                {timestampInfo.provenanceNote}
              </p>
            )}
          </div>
        )}

        {/* Forecast Time Slot (Open-Meteo CAMS ~45 km clearly tagged) */}
        <div className="rounded-lg border border-sky-border bg-sky-tint/45 p-3">
          <div className="flex flex-wrap items-center justify-between gap-1.5">
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-ink-900">
              <CalendarClock
                className="h-3.5 w-3.5 text-sky-accent"
                aria-hidden="true"
              />
              Top 2-Hour Forecast Window
            </span>
            <SourceTypeBadge
              sourceType={
                windowsEntry?.data?.sourceType ??
                (windowsEntry?.loading ? "model_forecast" : "unavailable")
              }
            />
          </div>

          {windowsEntry?.loading ? (
            <p className="mt-1.5 text-xs text-ink-500">
              Loading CAMS hourly forecast slots...
            </p>
          ) : bestSlot ? (
            <div className="mt-2 space-y-1">
              <p className="font-mono text-xs font-semibold text-ink-900 tabular-nums">
                {formatIstTimeRange(bestSlot.slotStartUtc, bestSlot.slotEndUtc)}
              </p>
              <div className="flex flex-wrap items-center gap-2 text-xs text-ink-700">
                <span className="tabular-nums">
                  Mean PM2.5:{" "}
                  <strong className="font-mono">
                    {formatPm25(bestSlot.meanPm25)}
                  </strong>
                </span>
                <CpcbBandBadge cpcb={bestSlot.indicativeCpcbBand} />
              </div>
              <p className="text-[11px] text-ink-600">{bestSlot.note}</p>
            </div>
          ) : (
            <p className="mt-1.5 text-xs text-ink-600">
              {windowsEntry?.failed
                ? "Forecast slots could not be loaded for this ground right now."
                : "No CAMS model forecast slots ingested for this ground yet."}
            </p>
          )}
        </div>

        {/* Outdoor Activity Recommendation */}
        {snapshot && (
          <div className="space-y-1">
            <p className="text-[11px] font-semibold uppercase tracking-wide text-ink-500">
              Activity Recommendation
            </p>
            <VerdictBadge
              verdict={snapshot.verdict}
              label={snapshot.verdictLabel}
            />
          </div>
        )}
      </div>

      {/* Card Footer Navigation Actions */}
      <div className="mt-5 flex flex-wrap items-center justify-between gap-2 border-t border-stone-border pt-3.5">
        <Link
          to={compareHref}
          className="inline-flex items-center gap-1 text-xs font-semibold text-forest-800 transition hover:text-forest-950 hover:underline"
        >
          <GitCompare className="h-3.5 w-3.5" aria-hidden="true" />
          Compare
        </Link>
        <Link
          to={`/map?groundId=${encodeURIComponent(ground.groundId)}`}
          className="inline-flex items-center gap-1 text-xs font-semibold text-ink-700 transition hover:text-forest-800 hover:underline"
        >
          <MapPin className="h-3.5 w-3.5" aria-hidden="true" />
          Stations Map
        </Link>
        <Link
          to={`/recommendations?groundIds=${encodeURIComponent(ground.groundId)}`}
          className="inline-flex items-center gap-1 text-xs font-semibold text-sky-accent transition hover:underline"
        >
          <Compass className="h-3.5 w-3.5" aria-hidden="true" />
          Audit Trail
          <ArrowUpRight className="h-3 w-3" aria-hidden="true" />
        </Link>
      </div>
    </article>
  );
}
