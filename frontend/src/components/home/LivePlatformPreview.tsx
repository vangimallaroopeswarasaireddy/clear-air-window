import { Link } from "react-router-dom";
import {
  ArrowRight,
  Clock,
  GitCompare,
  LayoutDashboard,
  MapPin,
} from "lucide-react";
import type { GroundItem } from "../../types/api";
import { formatDistanceKm, formatPm25 } from "../../lib/format";
import { describeObservationTimestamp } from "../../lib/freshness";
import { ConfidenceBadge } from "../common/ConfidenceBadge";
import { CpcbBandBadge } from "../common/CpcbBandBadge";
import { FreshnessBadge } from "../common/FreshnessBadge";
import { SourceTypeBadge } from "../common/SourceTypeBadge";
import { VerdictBadge } from "../common/VerdictBadge";
import { LoadingCard } from "../common/StateCard";

interface LivePlatformPreviewProps {
  grounds: GroundItem[];
  loading: boolean;
}

/**
 * Real live-API platform preview section on the Homepage.
 * Reuses actual domain components and /v1/grounds data — zero fabricated screenshots
 * or invented air-quality numbers.
 */
export function LivePlatformPreview({
  grounds,
  loading,
}: LivePlatformPreviewProps) {
  const previewGrounds = grounds.slice(0, 3);

  return (
    <section className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div className="space-y-1.5">
          <p className="text-xs font-semibold uppercase tracking-[0.12em] text-forest-700">
            Live Platform Preview
          </p>
          <h2 className="font-display text-2xl font-bold tracking-tight text-ink-900 sm:text-3xl">
            Real Environmental Data, Never Fabricated
          </h2>
          <p className="max-w-2xl text-sm leading-relaxed text-ink-600">
            Every figure displayed across Clear Air Window is queried live from
            the scheduled OpenAQ and Open-Meteo ingestion pipeline.
          </p>
        </div>

        <Link
          to="/dashboard"
          className="inline-flex items-center gap-1.5 text-sm font-semibold text-forest-800 hover:text-forest-900 hover:underline"
        >
          Open Full Dashboard
          <ArrowRight className="h-4 w-4" aria-hidden="true" />
        </Link>
      </div>

      {loading && previewGrounds.length === 0 && (
        <LoadingCard message="Loading live campus preview from /v1/grounds..." />
      )}

      {previewGrounds.length > 0 && (
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
          {previewGrounds.map((ground) => {
            const snap = ground.latestSnapshot;
            const timestampInfo = snap
              ? describeObservationTimestamp({
                  sourceType: snap.sourceType,
                  observedAtUtc: snap.observedAtUtc,
                })
              : null;
            return (
              <article
                key={ground.groundId}
                className="flex flex-col justify-between rounded-xl border border-stone-border bg-surface p-5 shadow-[0_1px_2px_rgba(20,58,47,0.04)]"
              >
                <div className="space-y-4">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <h3 className="font-display truncate text-base font-bold text-ink-900">
                        {ground.name}
                      </h3>
                      <p className="text-xs text-ink-500">
                        {ground.city} ·{" "}
                        <span className="capitalize">{ground.surface}</span>
                      </p>
                    </div>
                    {snap ? (
                      <ConfidenceBadge
                        band={snap.confidenceBand}
                        score={snap.confidenceScore}
                      />
                    ) : (
                      <ConfidenceBadge band="INSUFFICIENT" />
                    )}
                  </div>

                  {snap ? (
                    <>
                      <div className="rounded-lg border border-stone-border bg-canvas/70 p-3.5">
                        <p className="text-[11px] font-semibold uppercase tracking-wide text-ink-500">
                          Estimated PM2.5
                        </p>
                        <p className="font-mono mt-1 text-2xl font-semibold text-ink-900 tabular-nums">
                          {formatPm25(snap.estimatedPm25)}
                        </p>
                        <div className="mt-2 flex flex-wrap gap-1.5">
                          <CpcbBandBadge cpcb={snap.indicativeCpcbBand} />
                        </div>
                      </div>

                      <div className="space-y-2 text-xs text-ink-600">
                        <div className="flex items-center justify-between gap-2">
                          <span className="inline-flex items-center gap-1">
                            <MapPin
                              className="h-3.5 w-3.5 text-forest-700"
                              aria-hidden="true"
                            />
                            Nearest station
                          </span>
                          <span className="font-mono font-medium text-ink-900 tabular-nums">
                            {formatDistanceKm(snap.nearestStationDistanceKm)}
                          </span>
                        </div>
                        <div className="flex items-center justify-between gap-2">
                          <span className="inline-flex items-center gap-1">
                            <Clock
                              className="h-3.5 w-3.5 text-ink-500"
                              aria-hidden="true"
                            />
                            {timestampInfo?.timestampLabel ?? "Observed"}
                          </span>
                          <span className="font-mono text-ink-900 tabular-nums">
                            {timestampInfo?.compactSummary ?? "Unavailable"}
                          </span>
                        </div>
                        <div className="flex flex-wrap gap-1.5 pt-1">
                          <FreshnessBadge
                            tier={snap.freshnessTier}
                            sourceType={snap.sourceType}
                            observedAtUtc={snap.observedAtUtc}
                          />
                          <SourceTypeBadge sourceType={snap.sourceType} />
                        </div>
                      </div>

                      <VerdictBadge
                        verdict={snap.verdict}
                        label={snap.verdictLabel}
                      />
                    </>
                  ) : (
                    <p className="rounded-lg border border-dashed border-stone-strong bg-canvas/60 p-3.5 text-xs text-ink-600">
                      Awaiting scheduled observation ingestion for this ground.
                    </p>
                  )}
                </div>

                <div className="mt-4 flex items-center justify-between border-t border-stone-border pt-3 text-xs font-semibold">
                  <Link
                    to={`/recommendations?groundIds=${encodeURIComponent(ground.groundId)}`}
                    className="text-forest-800 hover:underline"
                  >
                    View Audit Trail
                  </Link>
                  <Link
                    to={`/map?groundId=${encodeURIComponent(ground.groundId)}`}
                    className="text-sky-accent hover:underline"
                  >
                    Inspect on Map
                  </Link>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Honest live-preview fallback when API is offline locally or 0 grounds exist */}
      {!loading && previewGrounds.length === 0 && (
        <div className="rounded-xl border border-stone-border bg-surface p-6">
          <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
            <Link
              to="/dashboard"
              className="group rounded-lg border border-stone-border bg-canvas/70 p-4 transition hover:border-forest-700"
            >
              <LayoutDashboard
                className="h-5 w-5 text-forest-800"
                aria-hidden="true"
              />
              <h3 className="font-display mt-3 text-sm font-bold text-ink-900 group-hover:text-forest-800">
                Live Monitoring Dashboard
              </h3>
              <p className="mt-1 text-xs leading-relaxed text-ink-600">
                Inspect PM2.5 readings (µg/m³), decoupled confidence scores,
                station distances, and ranked 2-hour CAMS windows.
              </p>
            </Link>

            <Link
              to="/compare"
              className="group rounded-lg border border-stone-border bg-canvas/70 p-4 transition hover:border-forest-700"
            >
              <GitCompare
                className="h-5 w-5 text-forest-800"
                aria-hidden="true"
              />
              <h3 className="font-display mt-3 text-sm font-bold text-ink-900 group-hover:text-forest-800">
                Side-by-Side Ground Comparison
              </h3>
              <p className="mt-1 text-xs leading-relaxed text-ink-600">
                Compare 2–4 campus grounds with P/F/M/R/D_pen breakdowns and
                stateless +4 hour stale-data simulations.
              </p>
            </Link>

            <Link
              to="/map"
              className="group rounded-lg border border-stone-border bg-canvas/70 p-4 transition hover:border-forest-700"
            >
              <MapPin
                className="h-5 w-5 text-forest-800"
                aria-hidden="true"
              />
              <h3 className="font-display mt-3 text-sm font-bold text-ink-900 group-hover:text-forest-800">
                Interactive Station Map
              </h3>
              <p className="mt-1 text-xs leading-relaxed text-ink-600">
                Explore verified campus ground coordinates, nearby OpenAQ
                stations, freshness markers, and distance connectors.
              </p>
            </Link>
          </div>
          <p className="mt-4 text-xs text-ink-500">
            Live campus cards render here automatically whenever{" "}
            <code className="font-mono">VITE_API_BASE_URL</code> is connected to
            an active Clear Air Window API. No synthetic or placeholder readings
            are shown.
          </p>
        </div>
      )}
    </section>
  );
}
