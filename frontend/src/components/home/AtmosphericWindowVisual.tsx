import { Link } from "react-router-dom";
import {
  ArrowRight,
  Clock,
  GitCompare,
  Loader2,
  MapPin,
  Radio,
  ShieldCheck,
  Wind,
} from "lucide-react";
import type { GroundItem } from "../../types/api";
import { formatDistanceKm, formatPm25 } from "../../lib/format";
import { describeObservationTimestamp } from "../../lib/freshness";
import { ConfidenceBadge } from "../common/ConfidenceBadge";

interface AtmosphericWindowVisualProps {
  grounds: GroundItem[];
  loading: boolean;
}

/**
 * Hero right-column Live Campus Snapshot card.
 * Displays real-time summary metrics and monitored grounds from GET /v1/grounds
 * when connected, with an honest plain-language fallback when offline (zero fabricated numbers).
 */
export function AtmosphericWindowVisual({
  grounds,
  loading,
}: AtmosphericWindowVisualProps) {
  const pm25Values = grounds
    .map((g) => g.latestSnapshot?.estimatedPm25)
    .filter((v): v is number => typeof v === "number" && Number.isFinite(v));

  const minPm25 = pm25Values.length > 0 ? Math.min(...pm25Values) : null;
  const maxPm25 = pm25Values.length > 0 ? Math.max(...pm25Values) : null;

  const reliableCount = grounds.filter((g) => {
    const band = g.latestSnapshot?.confidenceBand;
    return band === "HIGH" || band === "MEDIUM";
  }).length;

  const pm25RangeLabel =
    minPm25 !== null && maxPm25 !== null
      ? minPm25 === maxPm25
        ? `${minPm25.toFixed(1)} µg/m³`
        : `${minPm25.toFixed(1)}–${maxPm25.toFixed(1)} µg/m³`
      : "Awaiting data";

  if (loading && grounds.length === 0) {
    return (
      <div
        role="status"
        aria-live="polite"
        className="flex min-h-[376px] flex-col justify-between rounded-xl border border-stone-border bg-surface p-5 shadow-[0_2px_10px_rgba(20,58,47,0.05)] sm:p-6"
      >
        <div className="space-y-4">
          <div className="flex items-center justify-between gap-2 border-b border-stone-border pb-3.5">
            <div className="flex items-center gap-2 text-sm font-medium text-ink-600">
              <Loader2
                className="h-4 w-4 animate-spin text-forest-800"
                aria-hidden="true"
              />
              <span>Loading live campus snapshot from AWS...</span>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="h-[68px] animate-pulse rounded-lg border border-stone-border bg-canvas/80" />
            <div className="h-[68px] animate-pulse rounded-lg border border-stone-border bg-canvas/80" />
          </div>
          <div className="space-y-2">
            <div className="h-12 animate-pulse rounded-lg border border-stone-border bg-canvas/60" />
            <div className="h-12 animate-pulse rounded-lg border border-stone-border bg-canvas/60" />
            <div className="h-12 animate-pulse rounded-lg border border-stone-border bg-canvas/60" />
          </div>
        </div>
        <p className="pt-3 text-xs text-ink-500">
          Connecting to live OpenAQ and Open-Meteo CAMS monitoring pipeline...
        </p>
      </div>
    );
  }

  if (grounds.length === 0) {
    return (
      <div className="rounded-xl border border-stone-border bg-surface p-5 shadow-[0_2px_10px_rgba(20,58,47,0.05)] sm:p-6">
        <div className="flex items-center justify-between gap-2 border-b border-stone-border pb-3.5">
          <div>
            <p className="font-mono text-[11px] font-medium uppercase tracking-wider text-forest-700">
              How Every Ground Is Evaluated
            </p>
            <h2 className="font-display text-base font-bold text-ink-900">
              Two Independent Signals, Never Mixed
            </h2>
          </div>
        </div>

        <div className="mt-4 space-y-3 text-xs">
          <div className="flex items-start gap-3 rounded-lg border border-stone-border bg-canvas/75 p-3.5">
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-sage-200 bg-sage-50 text-forest-800">
              <Wind className="h-4 w-4" aria-hidden="true" />
            </span>
            <div>
              <p className="font-display text-sm font-bold text-ink-900">
                1. Raw PM2.5 Concentration (µg/m³)
              </p>
              <p className="mt-0.5 leading-relaxed text-ink-600">
                Distance- and recency-weighted ground estimates paired with
                indicative India CPCB bands.
              </p>
            </div>
          </div>

          <div className="flex items-start gap-3 rounded-lg border border-stone-border bg-canvas/75 p-3.5">
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-sky-border bg-sky-tint text-sky-accent">
              <ShieldCheck className="h-4 w-4" aria-hidden="true" />
            </span>
            <div>
              <p className="font-display text-sm font-bold text-ink-900">
                2. Data Confidence Score (0–100)
              </p>
              <p className="mt-0.5 leading-relaxed text-ink-600">
                Scores station proximity, observation age, pollutant
                completeness, and sensor reliability independently of air
                quality.
              </p>
            </div>
          </div>

          <div className="flex items-start gap-3 rounded-lg border border-stone-border bg-canvas/75 p-3.5">
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-stone-border bg-surface text-ink-700">
              <Clock className="h-4 w-4" aria-hidden="true" />
            </span>
            <div>
              <p className="font-display text-sm font-bold text-ink-900">
                3. Ranked 2-Hour Forecast Windows
              </p>
              <p className="mt-0.5 leading-relaxed text-ink-600">
                Open-Meteo CAMS (~45 km grid) hourly practice windows clearly
                badged separately from local ground stations.
              </p>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="rounded-xl border border-stone-border bg-surface p-5 shadow-[0_2px_10px_rgba(20,58,47,0.06)] sm:p-6">
      {/* Header */}
      <div className="flex items-center justify-between gap-2 border-b border-stone-border pb-3.5">
        <div>
          <p className="font-mono text-[11px] font-medium uppercase tracking-wider text-forest-700">
            Live Campus Snapshot
          </p>
          <h2 className="font-display text-base font-bold text-ink-900">
            Current Monitored Grounds
          </h2>
        </div>
        <span className="inline-flex items-center gap-1.5 rounded-full border border-sage-200 bg-sage-50 px-2.5 py-1 text-[11px] font-semibold text-forest-900">
          <Radio className="h-3 w-3 text-forest-700" aria-hidden="true" />
          {grounds.length} Active
        </span>
      </div>

      {/* Two Decoupled Summary KPIs */}
      <div className="mt-4 grid grid-cols-2 gap-3">
        <div className="rounded-lg border border-stone-border bg-canvas/75 p-3">
          <p className="inline-flex items-center gap-1 text-[11px] font-semibold text-ink-500">
            <Wind className="h-3.5 w-3.5 text-forest-700" aria-hidden="true" />
            PM2.5 Range
          </p>
          <p className="mt-1 font-mono text-base font-bold text-ink-900 tabular-nums sm:text-lg">
            {pm25RangeLabel}
          </p>
        </div>

        <div className="rounded-lg border border-stone-border bg-canvas/75 p-3">
          <p className="inline-flex items-center gap-1 text-[11px] font-semibold text-ink-500">
            <ShieldCheck
              className="h-3.5 w-3.5 text-sky-accent"
              aria-hidden="true"
            />
            High / Med Conf.
          </p>
          <p className="mt-1 font-mono text-base font-bold text-ink-900 tabular-nums sm:text-lg">
            {reliableCount} / {grounds.length} Grounds
          </p>
        </div>
      </div>

      {/* Live Ground List */}
      <div className="mt-4 divide-y divide-stone-border rounded-lg border border-stone-border bg-surface">
        {grounds.slice(0, 4).map((ground) => {
          const snap = ground.latestSnapshot;
          const timestampInfo = snap
            ? describeObservationTimestamp({
                sourceType: snap.sourceType,
                observedAtUtc: snap.observedAtUtc,
              })
            : null;
          return (
            <Link
              key={ground.groundId}
              to={`/recommendations?groundIds=${encodeURIComponent(ground.groundId)}`}
              className="flex items-center justify-between gap-3 px-3.5 py-2.5 transition-colors hover:bg-canvas/75"
            >
              <div className="min-w-0">
                <p className="font-display text-xs leading-snug font-bold text-ink-900 sm:text-sm">
                  {ground.name}
                </p>
                <p className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] text-ink-500">
                  <span>{ground.city}</span>
                  {snap && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span className="inline-flex items-center gap-0.5 font-mono tabular-nums">
                        <MapPin className="h-2.5 w-2.5" aria-hidden="true" />
                        {formatDistanceKm(snap.nearestStationDistanceKm)}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span className="tabular-nums">
                        {timestampInfo?.compactSummary ?? "Unavailable"}
                      </span>
                    </>
                  )}
                </p>
              </div>

              <div className="flex shrink-0 flex-col items-end gap-1">
                <span className="font-mono text-xs font-bold text-ink-900 tabular-nums sm:text-sm">
                  {snap ? formatPm25(snap.estimatedPm25) : "—"}
                </span>
                {snap ? (
                  <ConfidenceBadge
                    band={snap.confidenceBand}
                    score={snap.confidenceScore}
                  />
                ) : (
                  <ConfidenceBadge band="INSUFFICIENT" />
                )}
              </div>
            </Link>
          );
        })}
      </div>

      {/* Quick Footer Actions */}
      <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-stone-border pt-3 text-xs font-semibold">
        <Link
          to="/compare"
          className="inline-flex items-center gap-1.5 text-forest-800 hover:text-forest-950 hover:underline"
        >
          <GitCompare className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Compare Grounds</span>
        </Link>
        <Link
          to="/dashboard"
          className="inline-flex items-center gap-1 text-sky-accent hover:underline"
        >
          <span>Full Dashboard</span>
          <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
        </Link>
      </div>
    </div>
  );
}
