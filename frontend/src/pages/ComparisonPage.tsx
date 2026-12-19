import { useEffect, useMemo, useRef, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { Compass, Info, Loader2, PlusCircle, RefreshCw } from "lucide-react";
import { compareGrounds, compareGroundsPath } from "../lib/api";
import { formatIstDateTime } from "../lib/format";
import { useApiResource } from "../hooks/useApiResource";
import { useGrounds } from "../hooks/useGrounds";
import { useGroundWindowsMap } from "../hooks/useGroundWindowsMap";
import type { ContributorStation } from "../types/api";
import { Button, ButtonLink } from "../components/common/Button";
import { PageHeader } from "../components/common/PageHeader";
import { SimulationBanner } from "../components/common/SimulationBanner";
import { VerdictBadge } from "../components/common/VerdictBadge";
import {
  EmptyStateCard,
  ErrorStateCard,
  LoadingCard,
} from "../components/common/StateCard";
import { GroundSelector } from "../components/comparison/GroundSelector";
import { SimulationControls } from "../components/comparison/SimulationControls";
import { ComparisonColumn } from "../components/comparison/ComparisonColumn";

function parseCsvIds(raw: string | null): string[] {
  if (!raw) {
    return [];
  }
  const seen = new Set<string>();
  const result: string[] = [];
  for (const part of raw.split(",")) {
    const trimmed = part.trim();
    if (trimmed && !seen.has(trimmed)) {
      seen.add(trimmed);
      result.push(trimmed);
    }
  }
  return result;
}

export function ComparisonPage() {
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
  const seededDefaultsRef = useRef(false);
  const [windowsRefreshKey, setWindowsRefreshKey] = useState<number>(0);

  const validGroundIdSet = useMemo(
    () => new Set(allGrounds.map((g) => g.groundId)),
    [allGrounds],
  );

  // Filter out bogus URL ground IDs BEFORE slicing to 4 so valid IDs aren't discarded.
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

  const rawAgeOffsetParam = searchParams.get("ageOffsetMins");
  const ageOffsetMins = useMemo(() => {
    const raw = Number(rawAgeOffsetParam ?? "0");
    if (!Number.isFinite(raw) || raw < 0) {
      return 0;
    }
    return Math.min(10080, Math.round(raw));
  }, [rawAgeOffsetParam]);

  const staleStationIds = useMemo(
    () => parseCsvIds(searchParams.get("staleStationIds")),
    [searchParams],
  );

  useEffect(() => {
    if (allGrounds.length === 0) {
      return;
    }

    const invalidIds = rawAllIds.filter((id) => !validGroundIdSet.has(id));
    const truncatedIds = validSelectedIds.slice(4);
    const hasInvalidAge =
      rawAgeOffsetParam !== null &&
      (ageOffsetMins === 0 || String(ageOffsetMins) !== rawAgeOffsetParam);

    const notices: string[] = [];
    if (invalidIds.length > 0) {
      notices.push(`Unrecognized ground ID(s) ignored: ${invalidIds.join(", ")}.`);
    }
    if (truncatedIds.length > 0) {
      notices.push(
        `Maximum 4 grounds compared at once; ignored: ${truncatedIds.join(", ")}.`,
      );
    }
    setInvalidIdsNotice(notices.length > 0 ? notices.join(" ") : null);

    const shouldSeedDefaults =
      !seededDefaultsRef.current &&
      rawAllIds.length === 0 &&
      allGrounds.length >= 2;
    seededDefaultsRef.current = true;

    if (
      shouldSeedDefaults ||
      invalidIds.length > 0 ||
      truncatedIds.length > 0 ||
      hasInvalidAge
    ) {
      const next = new URLSearchParams(searchParams);
      if (shouldSeedDefaults) {
        const defaults = allGrounds.slice(0, Math.min(3, allGrounds.length));
        next.set("groundIds", defaults.map((g) => g.groundId).join(","));
      } else if (invalidIds.length > 0 || truncatedIds.length > 0) {
        if (selectedIds.length > 0) {
          next.set("groundIds", selectedIds.join(","));
        } else {
          next.delete("groundIds");
        }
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
    rawAgeOffsetParam,
    ageOffsetMins,
    searchParams,
    setSearchParams,
  ]);

  const updateParams = (updates: {
    groundIds?: string[];
    ageOffsetMins?: number;
    staleStationIds?: string[];
  }) => {
    const next = new URLSearchParams(searchParams);

    if (updates.groundIds !== undefined) {
      if (updates.groundIds.length > 0) {
        next.set("groundIds", updates.groundIds.join(","));
      } else {
        next.delete("groundIds");
      }
    }

    if (updates.ageOffsetMins !== undefined) {
      if (updates.ageOffsetMins > 0) {
        next.set("ageOffsetMins", String(updates.ageOffsetMins));
      } else {
        next.delete("ageOffsetMins");
      }
    }

    if (updates.staleStationIds !== undefined) {
      if (updates.staleStationIds.length > 0) {
        next.set("staleStationIds", updates.staleStationIds.join(","));
      } else {
        next.delete("staleStationIds");
      }
    }

    setSearchParams(next, { replace: true });
  };

  const handleToggleGround = (groundId: string) => {
    setInvalidIdsNotice(null);
    const exists = selectedIds.includes(groundId);
    const nextIds = exists
      ? selectedIds.filter((id) => id !== groundId)
      : [...selectedIds, groundId].slice(0, 4);
    updateParams({ groundIds: nextIds });
  };

  const handleToggleStaleStation = (stationId: string) => {
    const exists = staleStationIds.includes(stationId);
    const nextStale = exists
      ? staleStationIds.filter((id) => id !== stationId)
      : [...staleStationIds, stationId];
    updateParams({ staleStationIds: nextStale });
  };

  const handleResetSimulation = () => {
    updateParams({ ageOffsetMins: 0, staleStationIds: [] });
  };

  const canCompare =
    allGrounds.length >= 2 &&
    selectedIds.length >= 2 &&
    selectedIds.length <= 4;
  const selectedKey = selectedIds.join(",");
  const staleKey = staleStationIds.join(",");

  const compareQuery = useApiResource(
    (signal, { forceRefresh }) =>
      compareGrounds(
        selectedIds,
        {
          ageOffsetMins,
          staleStationIds,
        },
        signal,
        { forceRefresh },
      ),
    [selectedKey, ageOffsetMins, staleKey],
    canCompare,
    {
      cachePath: canCompare
        ? compareGroundsPath(selectedIds, { ageOffsetMins, staleStationIds })
        : null,
    },
  );

  const windowsMap = useGroundWindowsMap(
    canCompare ? selectedIds : [],
    windowsRefreshKey,
  );

  const availableStations = useMemo(() => {
    const map = new Map<string, ContributorStation>();
    for (const ground of compareQuery.data?.grounds ?? []) {
      for (const contributor of ground.contributors) {
        if (!map.has(contributor.stationId)) {
          map.set(contributor.stationId, contributor);
        }
      }
    }
    return Array.from(map.values());
  }, [compareQuery.data]);

  const stationNameMap = useMemo(() => {
    const map: Record<string, string> = {};
    for (const st of availableStations) {
      if (st.stationName) {
        map[st.stationId] = st.stationName;
      }
    }
    return map;
  }, [availableStations]);

  const winnerGroundName = useMemo(() => {
    const winnerId = compareQuery.data?.winnerGroundId;
    if (!winnerId) {
      return null;
    }
    return (
      compareQuery.data?.grounds.find((g) => g.groundId === winnerId)
        ?.groundName ?? winnerId
    );
  }, [compareQuery.data]);

  const auditLinkQuery = useMemo(() => {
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
    return qs.toString();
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

  const columnCount = compareQuery.data?.grounds.length ?? selectedIds.length;
  // Use balanced 2x2 grid for 4 grounds instead of an orphan 4th card under 3 columns
  const gridColsClass =
    columnCount === 3
      ? "grid-cols-1 md:grid-cols-2 xl:grid-cols-3"
      : "grid-cols-1 md:grid-cols-2";

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Side-by-Side Decoupled Analysis"
        title="Ground Comparison"
        description="Compare 2–4 campus grounds simultaneously across estimated PM2.5 (µg/m³), data confidence breakdowns (P / F / M / R / D_pen), station distance, observation freshness, and CAMS forecasts."
        actions={
          <>
            {canCompare && (
              <ButtonLink
                to={`/recommendations?${auditLinkQuery}`}
                variant="primary"
                size="sm"
              >
                <Compass className="h-4 w-4" aria-hidden="true" />
                <span>View Audit Trail</span>
              </ButtonLink>
            )}
            <Button
              variant="secondary"
              size="sm"
              onClick={() => {
                groundsQuery.refetch();
                compareQuery.refetch();
                setWindowsRefreshKey((prev) => prev + 1);
              }}
            >
              <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Refresh</span>
            </Button>
          </>
        }
      />

      <SimulationBanner
        simulation={compareQuery.data?.simulation ?? localSimFallback}
        stationNameMap={stationNameMap}
        onReset={handleResetSimulation}
      />

      {invalidIdsNotice && (
        <div
          role="status"
          className="rounded-lg border border-amber-300 bg-amber-50 px-4 py-2.5 text-xs font-medium text-amber-950"
        >
          {invalidIdsNotice}
        </div>
      )}

      <SimulationControls
        ageOffsetMins={ageOffsetMins}
        onAgeOffsetChange={(mins) => updateParams({ ageOffsetMins: mins })}
        staleStationIds={staleStationIds}
        onToggleStaleStation={handleToggleStaleStation}
        availableStations={availableStations}
        onReset={handleResetSimulation}
      />

      {groundsQuery.loading && !groundsQuery.data && (
        <LoadingCard message="Loading available campus grounds from /v1/grounds..." />
      )}

      {groundsQuery.error && (
        <ErrorStateCard
          title="Unable to load campus grounds for comparison"
          error={groundsQuery.error}
          onRetry={groundsQuery.refetch}
        />
      )}

      {groundsQuery.data && allGrounds.length < 2 && (
        <EmptyStateCard
          title="At least 2 active grounds are required for comparison"
          description={`Currently ${allGrounds.length} active ground is registered in the backend. Add or seed at least 2 campus grounds via Admin & Operations to run a side-by-side /v1/compare analysis.`}
          action={
            <ButtonLink to="/admin" variant="primary" size="sm">
              <PlusCircle className="h-4 w-4" aria-hidden="true" />
              <span>Manage Grounds in Admin</span>
            </ButtonLink>
          }
        />
      )}

      {groundsQuery.data && allGrounds.length >= 2 && (
        <>
          <GroundSelector
            grounds={allGrounds}
            selectedIds={selectedIds}
            onToggleGround={handleToggleGround}
            minSelect={2}
            maxSelect={4}
          />

          {canCompare && compareQuery.loading && !compareQuery.data && (
            <LoadingCard message="Evaluating decoupled PM2.5 and confidence factors via /v1/compare..." />
          )}

          {canCompare && compareQuery.error && (
            <ErrorStateCard
              title="Comparison request failed"
              error={compareQuery.error}
              onRetry={compareQuery.refetch}
            />
          )}

          {canCompare && compareQuery.data && (
            <div
              aria-busy={compareQuery.loading}
              className={`space-y-5 transition-opacity duration-150 ${
                compareQuery.loading ? "opacity-60" : "opacity-100"
              }`}
            >
              {compareQuery.loading && (
                <div
                  role="status"
                  aria-live="polite"
                  className="inline-flex items-center gap-2 rounded-lg border border-sky-border bg-sky-tint px-3.5 py-2 text-xs font-semibold text-sky-accent"
                >
                  <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                  <span>Updating decoupled PM2.5 &amp; confidence scores...</span>
                </div>
              )}

              <section className="space-y-3 rounded-xl border border-stone-border bg-surface p-5 shadow-[0_1px_2px_rgba(20,58,47,0.04)]">
                <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                  <div className="flex flex-wrap items-center gap-2.5">
                    <VerdictBadge
                      verdict={compareQuery.data?.verdict}
                      label={compareQuery.data.verdictLabel}
                    />
                    {winnerGroundName && (
                      <span className="font-display text-sm font-bold text-ink-900">
                        Leading Ground: {winnerGroundName}
                      </span>
                    )}
                  </div>
                  <span className="font-mono text-xs text-ink-500 tabular-nums">
                    Evaluated: {formatIstDateTime(compareQuery.data.generatedAtUtc)}
                  </span>
                </div>

                <p className="text-sm leading-relaxed text-ink-700">
                  {compareQuery.data.summaryReason}
                </p>

                {compareQuery.data.missingDataDisclosures.length > 0 && (
                  <div className="rounded-lg border border-amber-300 bg-amber-50/75 p-3 text-xs text-amber-950">
                    <p className="font-semibold">Missing-Data Disclosures:</p>
                    <ul className="mt-1 space-y-0.5">
                      {compareQuery.data.missingDataDisclosures.map(
                        (item, idx) => (
                          <li key={`comp-disc-${idx}`}>• {item}</li>
                        ),
                      )}
                    </ul>
                  </div>
                )}

                <div className="flex items-start gap-2 border-t border-stone-border pt-2.5 text-xs text-ink-500">
                  <Info
                    className="mt-0.5 h-3.5 w-3.5 shrink-0 text-sky-accent"
                    aria-hidden="true"
                  />
                  <span>{compareQuery.data.cpcbNote}</span>
                </div>
              </section>

              <div className={`grid gap-5 ${gridColsClass}`}>
                {compareQuery.data.grounds.map((entry) => (
                  <ComparisonColumn
                    key={entry.groundId}
                    entry={entry}
                    isWinner={
                      compareQuery.data?.winnerGroundId === entry.groundId
                    }
                    verdict={compareQuery.data?.verdict}
                    windowsEntry={windowsMap[entry.groundId]}
                    auditLinkQuery={auditLinkQuery}
                  />
                ))}
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
}
