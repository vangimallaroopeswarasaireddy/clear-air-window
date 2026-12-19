import { useEffect, useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import {
  CalendarClock,
  Clock,
  GitCompare,
  MapPin,
  PlusCircle,
  RefreshCw,
} from "lucide-react";
import {
  getForecastWindows,
  getForecastWindowsPath,
  getRecommendations,
  getRecommendationsPath,
} from "../lib/api";
import {
  formatIstDateTime,
  formatIstTimeRange,
  formatPm25,
} from "../lib/format";
import { describeObservationTimestamp } from "../lib/freshness";
import { useApiResource } from "../hooks/useApiResource";
import { useGrounds } from "../hooks/useGrounds";
import { Button, ButtonLink } from "../components/common/Button";
import { PageHeader } from "../components/common/PageHeader";
import { ConfidenceBadge } from "../components/common/ConfidenceBadge";
import { CpcbBandBadge } from "../components/common/CpcbBandBadge";
import { FreshnessBadge } from "../components/common/FreshnessBadge";
import { SimulationBanner } from "../components/common/SimulationBanner";
import { SourceTypeBadge } from "../components/common/SourceTypeBadge";
import { VerdictBadge } from "../components/common/VerdictBadge";
import {
  EmptyStateCard,
  ErrorStateCard,
  LoadingCard,
} from "../components/common/StateCard";
import { FactorBreakdownBars } from "../components/comparison/FactorBreakdownBars";
import { GroundSelector } from "../components/comparison/GroundSelector";
import { VerdictSummaryCard } from "../components/recommendation/VerdictSummaryCard";
import { StationWeightsTable } from "../components/recommendation/StationWeightsTable";
import { AuditTrailPanel } from "../components/recommendation/AuditTrailPanel";

function parseCsvIds(raw: string | null): string[] {
  if (!raw) {
    return [];
  }
  const seen = new Set<string>();
  const out: string[] = [];
  for (const part of raw.split(",")) {
    const cleaned = part.trim();
    if (cleaned && !seen.has(cleaned)) {
      seen.add(cleaned);
      out.push(cleaned);
    }
  }
  return out;
}

const DURATION_OPTIONS = [1, 2, 3, 4] as const;

export function RecommendationPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const groundsQuery = useGrounds();
  const allGrounds = useMemo(
    () => groundsQuery.data?.grounds ?? [],
    [groundsQuery.data],
  );

  const rawAllIds = useMemo(
    () => parseCsvIds(searchParams.get("groundIds")),
    [searchParams],
  );
  const [invalidIdsNotice, setInvalidIdsNotice] = useState<string | null>(null);

  const validGroundIdSet = useMemo(
    () => new Set(allGrounds.map((g) => g.groundId)),
    [allGrounds],
  );

  // Filter out bogus URL IDs BEFORE slicing to 4.
  const validSelectedIds = useMemo(() => {
    if (allGrounds.length === 0) {
      return rawAllIds;
    }
    return rawAllIds.filter((id) => validGroundIdSet.has(id));
  }, [allGrounds.length, rawAllIds, validGroundIdSet]);

  const selectedIds = useMemo(
    () => validSelectedIds.slice(0, 4),
    [validSelectedIds],
  );

  const rawDurationParam = searchParams.get("durationHrs");
  const durationHrs = useMemo(() => {
    const parsed = Number(rawDurationParam ?? "2");
    if (!Number.isFinite(parsed) || parsed < 1 || parsed > 4) {
      return 2;
    }
    return Math.round(parsed);
  }, [rawDurationParam]);

  const rawAgeOffsetParam = searchParams.get("ageOffsetMins");
  const ageOffsetMins = useMemo(() => {
    const parsed = Number(rawAgeOffsetParam ?? "0");
    return Number.isFinite(parsed) && parsed > 0
      ? Math.min(10080, Math.round(parsed))
      : 0;
  }, [rawAgeOffsetParam]);

  const staleStationIds = useMemo(
    () => parseCsvIds(searchParams.get("staleStationIds")),
    [searchParams],
  );

  // Normalize missing/invalid groundIds, durationHrs, and ageOffsetMins cleanly
  useEffect(() => {
    const first = allGrounds[0];
    if (!first) {
      return;
    }
    const invalidIds = rawAllIds.filter((id) => !validGroundIdSet.has(id));
    const truncatedIds = validSelectedIds.slice(4);
    const hasInvalidDuration =
      rawDurationParam !== null && String(durationHrs) !== rawDurationParam;
    const hasInvalidAge =
      rawAgeOffsetParam !== null &&
      (ageOffsetMins === 0 || String(ageOffsetMins) !== rawAgeOffsetParam);

    const notices: string[] = [];
    if (invalidIds.length > 0) {
      notices.push(`Unrecognized ground ID(s) ignored: ${invalidIds.join(", ")}.`);
    }
    if (truncatedIds.length > 0) {
      notices.push(
        `Maximum 4 grounds evaluated at once; ignored: ${truncatedIds.join(", ")}.`,
      );
    }
    setInvalidIdsNotice(notices.length > 0 ? notices.join(" ") : null);

    if (
      selectedIds.length === 0 ||
      invalidIds.length > 0 ||
      truncatedIds.length > 0 ||
      hasInvalidDuration ||
      hasInvalidAge
    ) {
      const next = new URLSearchParams(searchParams);
      if (selectedIds.length === 0) {
        next.set("groundIds", first.groundId);
      } else if (invalidIds.length > 0 || truncatedIds.length > 0) {
        next.set("groundIds", selectedIds.join(","));
      }
      if (hasInvalidDuration) {
        next.set("durationHrs", String(durationHrs));
      }
      if (hasInvalidAge) {
        if (ageOffsetMins > 0) {
          next.set("ageOffsetMins", String(ageOffsetMins));
        } else {
          next.delete("ageOffsetMins");
        }
      }
      setSearchParams(next, { replace: true });
    }
  }, [
    allGrounds,
    rawAllIds,
    validSelectedIds,
    selectedIds,
    validGroundIdSet,
    rawDurationParam,
    durationHrs,
    rawAgeOffsetParam,
    ageOffsetMins,
    searchParams,
    setSearchParams,
  ]);

  const updateParams = (updates: {
    groundIds?: string[];
    durationHrs?: number;
    clearSimulation?: boolean;
  }) => {
    const next = new URLSearchParams(searchParams);
    if (updates.groundIds !== undefined) {
      if (updates.groundIds.length > 0) {
        next.set("groundIds", updates.groundIds.join(","));
      } else {
        next.delete("groundIds");
      }
    }
    if (updates.durationHrs !== undefined) {
      next.set("durationHrs", String(updates.durationHrs));
    }
    if (updates.clearSimulation) {
      next.delete("ageOffsetMins");
      next.delete("staleStationIds");
    }
    setSearchParams(next, { replace: true });
  };

  const handleToggleGround = (groundId: string) => {
    setInvalidIdsNotice(null);
    const exists = selectedIds.includes(groundId);
    if (exists && selectedIds.length === 1) {
      return;
    }
    const nextIds = exists
      ? selectedIds.filter((id) => id !== groundId)
      : [...selectedIds, groundId].slice(0, 4);
    updateParams({ groundIds: nextIds });
  };

  const hasSelection = allGrounds.length > 0 && selectedIds.length >= 1;
  const selectedKey = selectedIds.join(",");
  const staleKey = staleStationIds.join(",");

  const recQuery = useApiResource(
    (signal, { forceRefresh }) =>
      getRecommendations(
        selectedIds,
        {
          durationHrs,
          simulation: {
            ageOffsetMins,
            staleStationIds,
          },
          forceRefresh,
        },
        signal,
      ),
    [selectedKey, durationHrs, ageOffsetMins, staleKey],
    hasSelection,
    {
      cachePath: hasSelection
        ? getRecommendationsPath(selectedIds, {
            durationHrs,
            simulation: {
              ageOffsetMins,
              staleStationIds,
            },
          })
        : null,
    },
  );

  const primaryGroundId =
    (!recQuery.loading ? recQuery.data?.winnerGroundId : null) ??
    selectedIds[0] ??
    "";

  const windowsQuery = useApiResource(
    (signal, { forceRefresh }) =>
      getForecastWindows(
        primaryGroundId,
        { hours: 48, slotLengthHrs: durationHrs, forceRefresh },
        signal,
      ),
    [primaryGroundId, durationHrs],
    primaryGroundId.length > 0,
    {
      cachePath:
        primaryGroundId.length > 0
          ? getForecastWindowsPath(primaryGroundId, {
              hours: 48,
              slotLengthHrs: durationHrs,
            })
          : null,
    },
  );

  const windowsReady =
    !windowsQuery.loading &&
    windowsQuery.data?.groundId === primaryGroundId &&
    windowsQuery.data?.slotLengthHrs === durationHrs;
  const activeWindows = windowsReady ? windowsQuery.data : null;
  const topSlot = activeWindows?.rankedSlots?.[0] ?? null;

  const backToCompareHref = useMemo(() => {
    const qs = new URLSearchParams();
    if (selectedIds.length > 0) {
      qs.set("groundIds", selectedIds.join(","));
    }
    if (ageOffsetMins > 0) {
      qs.set("ageOffsetMins", String(ageOffsetMins));
    }
    if (staleStationIds.length > 0) {
      qs.set("staleStationIds", staleStationIds.join(","));
    }
    return `/compare?${qs.toString()}`;
  }, [selectedIds, ageOffsetMins, staleStationIds]);

  const localSimFallback =
    ageOffsetMins > 0 || staleStationIds.length > 0
      ? {
          simulationActive: true,
          ageOffsetMins,
          staleStationIds,
          bannerText: "SIMULATION ACTIVE — STORED DATA UNCHANGED",
        }
      : null;

  const stationNameMap = useMemo(() => {
    const map: Record<string, string> = {};
    for (const g of recQuery.data?.groundsEvaluated ?? []) {
      for (const c of g.contributors) {
        if (c.stationName) {
          map[c.stationId] = c.stationName;
        }
      }
    }
    return map;
  }, [recQuery.data]);

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Transparent Decision Rationale"
        title="Recommendation Details & Audit Trail"
        description="Inspect why a recommendation verdict was produced, including decoupled PM2.5 and confidence scores, station contribution weights, CAMS practice windows, and data disclosures."
        actions={
          <>
            {selectedIds.length >= 2 && (
              <ButtonLink to={backToCompareHref} variant="primary" size="sm">
                <GitCompare className="h-4 w-4" aria-hidden="true" />
                <span>Back to Comparison</span>
              </ButtonLink>
            )}
            <Button
              variant="secondary"
              size="sm"
              onClick={() => {
                groundsQuery.refetch();
                recQuery.refetch();
                windowsQuery.refetch();
              }}
            >
              <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Refresh</span>
            </Button>
          </>
        }
      />

      <SimulationBanner
        simulation={recQuery.data?.simulation ?? localSimFallback}
        stationNameMap={stationNameMap}
        onReset={() => updateParams({ clearSimulation: true })}
      />

      {invalidIdsNotice && (
        <div
          role="status"
          className="rounded-lg border border-amber-300 bg-amber-50 px-4 py-2.5 text-xs font-medium text-amber-950"
        >
          {invalidIdsNotice}
        </div>
      )}

      {groundsQuery.loading && !groundsQuery.data && (
        <LoadingCard message="Loading campus grounds from /v1/grounds..." />
      )}

      {groundsQuery.error && (
        <ErrorStateCard
          title="Unable to load campus grounds"
          error={groundsQuery.error}
          onRetry={groundsQuery.refetch}
        />
      )}

      {groundsQuery.data && allGrounds.length === 0 && (
        <EmptyStateCard
          title="No active campus grounds available"
          description="Register or seed at least one campus ground via Admin & Operations to inspect recommendation rationales and station audit trails."
          action={
            <ButtonLink to="/admin" variant="primary" size="sm">
              <PlusCircle className="h-4 w-4" aria-hidden="true" />
              <span>Open Admin &amp; Operations</span>
            </ButtonLink>
          }
        />
      )}

      {groundsQuery.data && allGrounds.length > 0 && (
        <>
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
            <div className="lg:col-span-9">
              <GroundSelector
                grounds={allGrounds}
                selectedIds={selectedIds}
                onToggleGround={handleToggleGround}
                minSelect={1}
                maxSelect={4}
                title="Select Grounds to Evaluate"
                description="Choose 1 to 4 campus grounds to inspect evidence breakdowns, station weights, and ranked forecast windows."
                endpointLabel="/v1/recommendations"
              />
            </div>

            <div className="rounded-xl border border-stone-border bg-surface p-4 shadow-[0_1px_2px_rgba(20,58,47,0.04)] lg:col-span-3">
              <p className="font-display text-xs font-bold text-ink-900">
                Activity Duration
              </p>
              <p className="mt-0.5 text-xs text-ink-500">
                Practice window slot length
              </p>
              <div
                role="group"
                aria-label="Activity duration in hours"
                className="mt-3 flex flex-wrap gap-1.5"
              >
                {DURATION_OPTIONS.map((hrs) => {
                  const active = durationHrs === hrs;
                  return (
                    <button
                      key={hrs}
                      type="button"
                      onClick={() => updateParams({ durationHrs: hrs })}
                      aria-pressed={active}
                      className={`min-h-[38px] rounded-lg border px-3 py-1.5 font-mono text-xs font-semibold transition-colors sm:min-h-0 ${
                        active
                          ? "border-forest-900 bg-forest-900 text-white"
                          : "border-stone-border bg-canvas text-ink-700 hover:border-stone-strong hover:bg-surface-muted/70"
                      }`}
                    >
                      {`${hrs}h`}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {recQuery.loading && !recQuery.data && (
            <LoadingCard message="Generating recommendation rationale from /v1/recommendations..." />
          )}

          {recQuery.error && (
            <ErrorStateCard
              title="Unable to generate recommendation details"
              error={recQuery.error}
              onRetry={recQuery.refetch}
            />
          )}

          {recQuery.data && (
            <div
              aria-busy={recQuery.loading}
              className={`space-y-6 transition-opacity duration-150 ${
                recQuery.loading ? "opacity-60" : "opacity-100"
              }`}
            >
              <VerdictSummaryCard
                recommendation={recQuery.data}
                recommendedSlot={topSlot}
              />

              {/* Per-Ground Detailed Evidence Cards */}
              <div className="space-y-4">
                <h2 className="font-display text-base font-bold text-ink-900">
                  Evaluated Ground Evidence ({recQuery.data.groundsEvaluated.length})
                </h2>

                <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
                  {recQuery.data.groundsEvaluated.map((entry) => {
                    const timestampInfo = describeObservationTimestamp({
                      sourceType: entry.sourceType,
                      observedAtUtc: entry.observedAtUtc,
                      lastReportedAgo: entry.lastReportedAgo,
                    });
                    return (
                    <article
                      key={entry.groundId}
                      className="space-y-4 rounded-xl border border-stone-border bg-surface p-5 shadow-[0_1px_2px_rgba(20,58,47,0.04)]"
                    >
                      <div className="flex flex-wrap items-start justify-between gap-2 border-b border-stone-border pb-3">
                        <div>
                          <h3 className="font-display text-base font-bold text-ink-900">
                            {entry.groundName}
                          </h3>
                          <p className="text-xs text-ink-500">
                            {entry.city} ·{" "}
                            <span className="font-mono text-[11px]">
                              {entry.groundId}
                            </span>
                          </p>
                        </div>
                        <ConfidenceBadge
                          band={entry.confidenceBand}
                          score={entry.confidenceScore}
                        />
                      </div>

                      <p className="text-xs leading-relaxed text-ink-700">
                        {entry.reason}
                      </p>

                      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                        <div className="rounded-lg border border-stone-border bg-canvas/75 p-3">
                          <p className="text-[11px] font-semibold uppercase tracking-wide text-ink-500">
                            Estimated PM2.5
                          </p>
                          <p className="mt-1 font-display text-xl font-bold text-ink-900 tabular-nums">
                            {formatPm25(entry.estimatedPm25)}
                          </p>
                          <div className="mt-2 flex flex-wrap gap-1.5">
                            <CpcbBandBadge cpcb={entry.indicativeCpcbBand} />
                            <SourceTypeBadge sourceType={entry.sourceType} />
                          </div>
                        </div>

                        <div className="space-y-1.5 rounded-lg border border-stone-border bg-canvas/75 p-3 text-xs">
                          <p className="text-[11px] font-semibold uppercase tracking-wide text-ink-500">
                            {timestampInfo.sectionHeading}
                          </p>
                          <FreshnessBadge
                            tier={entry.freshnessTier}
                            sourceType={entry.sourceType}
                            observedAtUtc={entry.observedAtUtc}
                          />
                          <p className="pt-1 text-ink-700 tabular-nums">
                            <Clock
                              className="mr-1 inline h-3 w-3 text-ink-500"
                              aria-hidden="true"
                            />
                            {timestampInfo.timestampLabel}:{" "}
                            {timestampInfo.formattedTimestamp}
                          </p>
                          <p className="font-mono text-[11px] text-ink-500 tabular-nums">
                            Ingested: {formatIstDateTime(entry.ingestedAtUtc)}
                          </p>
                          {timestampInfo.provenanceNote && (
                            <p className="text-[11px] leading-snug text-ink-600">
                              {timestampInfo.provenanceNote}
                            </p>
                          )}
                        </div>
                      </div>

                      <FactorBreakdownBars
                        breakdown={entry.breakdown}
                        disagreementFlag={entry.disagreementFlag}
                      />

                      <div className="flex justify-end border-t border-stone-border pt-2.5">
                        <Link
                          to={`/map?groundId=${encodeURIComponent(entry.groundId)}`}
                          className="inline-flex items-center gap-1 text-xs font-semibold text-forest-800 hover:text-forest-950 hover:underline"
                        >
                          <MapPin className="h-3.5 w-3.5" aria-hidden="true" />
                          Inspect Stations on Map
                        </Link>
                      </div>
                    </article>
                    );
                  })}
                </div>
              </div>

              {/* Station Contribution Weights Tables */}
              <div className="space-y-4">
                {recQuery.data.groundsEvaluated.map((entry) => (
                  <StationWeightsTable
                    key={`weights-${entry.groundId}`}
                    groundName={entry.groundName}
                    contributors={entry.contributors}
                  />
                ))}
              </div>

              {/* Ranked Forecast Practice Slots (Open-Meteo CAMS ~45 km) */}
              {activeWindows && (
                <section className="space-y-3 rounded-xl border border-stone-border bg-surface p-5 shadow-[0_1px_2px_rgba(20,58,47,0.04)]">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <CalendarClock
                        className="h-4 w-4 text-sky-accent"
                        aria-hidden="true"
                      />
                      <h2 className="font-display text-sm font-bold text-ink-900">
                        Ranked {durationHrs}-Hour Forecast Practice Windows
                      </h2>
                    </div>
                    <SourceTypeBadge sourceType={activeWindows.sourceType} />
                  </div>
                  <p className="text-xs text-ink-600">
                    {activeWindows.modelNotice}
                  </p>

                  {activeWindows.rankedSlots.length === 0 ? (
                    <p className="rounded-lg border border-dashed border-stone-strong bg-canvas/75 p-4 text-xs text-ink-600">
                      No ranked CAMS forecast slots are available yet for this
                      ground.
                    </p>
                  ) : (
                    <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
                      {activeWindows.rankedSlots.slice(0, 3).map((slot) => (
                        <div
                          key={`${slot.rank}-${slot.slotStartUtc}`}
                          className="space-y-2 rounded-lg border border-stone-border bg-canvas/75 p-3.5 text-xs"
                        >
                          <div className="flex items-center justify-between">
                            <span className="rounded-md border border-sky-border bg-sky-tint px-2 py-0.5 font-mono text-[11px] font-bold text-sky-accent">
                              Rank #{slot.rank}
                            </span>
                            <span className="font-mono font-semibold text-ink-900 tabular-nums">
                              Mean {formatPm25(slot.meanPm25)}
                            </span>
                          </div>
                          <p className="font-display font-semibold text-ink-900 tabular-nums">
                            {formatIstTimeRange(
                              slot.slotStartUtc,
                              slot.slotEndUtc,
                            )}
                          </p>
                          <div className="flex flex-wrap gap-1.5">
                            <CpcbBandBadge cpcb={slot.indicativeCpcbBand} />
                            <VerdictBadge
                              verdict={slot.verdict}
                              label={slot.verdictLabel}
                            />
                          </div>
                          <p className="text-[11px] leading-relaxed text-ink-600">
                            {slot.note}
                          </p>
                        </div>
                      ))}
                    </div>
                  )}
                </section>
              )}

              {/* Full Recommendation Audit Trail */}
              <AuditTrailPanel
                recommendation={recQuery.data}
                modelNotice={activeWindows?.modelNotice}
              />
            </div>
          )}
        </>
      )}
    </div>
  );
}
