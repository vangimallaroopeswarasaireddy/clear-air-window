import { useEffect, useMemo } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { Compass, Info, PlusCircle, RefreshCw } from "lucide-react";
import { compareGrounds } from "../lib/api";
import { formatIstDateTime } from "../lib/format";
import { useApiResource } from "../hooks/useApiResource";
import { useGrounds } from "../hooks/useGrounds";
import { useGroundWindowsMap } from "../hooks/useGroundWindowsMap";
import type { ContributorStation } from "../types/api";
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

  const selectedIds = useMemo(
    () => parseCsvIds(searchParams.get("groundIds")).slice(0, 4),
    [searchParams],
  );

  const ageOffsetMins = useMemo(() => {
    const raw = Number(searchParams.get("ageOffsetMins") ?? "0");
    if (!Number.isFinite(raw) || raw < 0) {
      return 0;
    }
    return Math.min(10080, Math.round(raw));
  }, [searchParams]);

  const staleStationIds = useMemo(
    () => parseCsvIds(searchParams.get("staleStationIds")),
    [searchParams],
  );

  // Auto-select first 2–3 active grounds when none are in URL yet
  useEffect(() => {
    if (selectedIds.length === 0 && allGrounds.length >= 2) {
      const defaults = allGrounds.slice(0, Math.min(3, allGrounds.length));
      const next = new URLSearchParams(searchParams);
      next.set("groundIds", defaults.map((g) => g.groundId).join(","));
      setSearchParams(next, { replace: true });
    }
  }, [allGrounds, selectedIds.length, searchParams, setSearchParams]);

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

  const canCompare = selectedIds.length >= 2 && selectedIds.length <= 4;
  const selectedKey = selectedIds.join(",");
  const staleKey = staleStationIds.join(",");

  const compareQuery = useApiResource(
    (signal) =>
      compareGrounds(
        selectedIds,
        {
          ageOffsetMins,
          staleStationIds,
        },
        signal,
      ),
    [selectedKey, ageOffsetMins, staleKey],
    canCompare,
  );

  const windowsMap = useGroundWindowsMap(canCompare ? selectedIds : []);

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

  const gridColsClass =
    (compareQuery.data?.grounds.length ?? selectedIds.length) >= 3
      ? "grid-cols-1 md:grid-cols-2 xl:grid-cols-3"
      : "grid-cols-1 lg:grid-cols-2";

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Side-by-Side Decoupled Analysis"
        title="Ground Comparison"
        description="Compare 2–4 campus grounds simultaneously across estimated PM2.5 (µg/m³), data confidence breakdowns (P / F / M / R / D_pen), station distance, observation freshness, and CAMS forecasts."
        actions={
          <>
            {canCompare && (
              <Link
                to={`/recommendations?${auditLinkQuery}`}
                className="inline-flex items-center gap-1.5 rounded-lg bg-teal-700 px-4 py-2 text-xs font-semibold text-white transition hover:bg-teal-800"
              >
                <Compass className="h-4 w-4" aria-hidden="true" />
                View Audit Trail
              </Link>
            )}
            <button
              type="button"
              onClick={() => {
                groundsQuery.refetch();
                compareQuery.refetch();
              }}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-50"
            >
              <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
              Refresh
            </button>
          </>
        }
      />

      {/* Simulation Active Banner */}
      <SimulationBanner
        simulation={compareQuery.data?.simulation ?? localSimFallback}
        onReset={handleResetSimulation}
      />

      {/* Simulation Controls (Always Accessible for Judges / Demo) */}
      <SimulationControls
        ageOffsetMins={ageOffsetMins}
        onAgeOffsetChange={(mins) => updateParams({ ageOffsetMins: mins })}
        staleStationIds={staleStationIds}
        onToggleStaleStation={handleToggleStaleStation}
        availableStations={availableStations}
        onReset={handleResetSimulation}
      />

      {/* Grounds List Loading / Error */}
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
            <Link
              to="/admin"
              className="inline-flex items-center gap-1.5 rounded-lg bg-teal-700 px-4 py-2 text-xs font-semibold text-white transition hover:bg-teal-800"
            >
              <PlusCircle className="h-4 w-4" aria-hidden="true" />
              Manage Grounds in Admin
            </Link>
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
            <>
              {/* Recommendation Explanation & Verdict Summary */}
              <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs space-y-3">
                <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                  <div className="flex flex-wrap items-center gap-2.5">
                    <VerdictBadge
                      verdict={compareQuery.data.verdict}
                      label={compareQuery.data.verdictLabel}
                    />
                    {winnerGroundName && (
                      <span className="text-sm font-bold text-slate-900">
                        Leading Ground: {winnerGroundName}
                      </span>
                    )}
                  </div>
                  <span className="text-xs text-slate-500 tabular-nums">
                    Evaluated: {formatIstDateTime(compareQuery.data.generatedAtUtc)}
                  </span>
                </div>

                <p className="text-sm leading-relaxed text-slate-700">
                  {compareQuery.data.summaryReason}
                </p>

                {compareQuery.data.missingDataDisclosures.length > 0 && (
                  <div className="rounded-lg border border-amber-200 bg-amber-50/70 p-3 text-xs text-amber-950">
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

                <div className="flex items-start gap-2 border-t border-slate-100 pt-2.5 text-xs text-slate-500">
                  <Info
                    className="mt-0.5 h-3.5 w-3.5 shrink-0 text-sky-700"
                    aria-hidden="true"
                  />
                  <span>{compareQuery.data.cpcbNote}</span>
                </div>
              </section>

              {/* Side-by-Side Ground Comparison Grid */}
              <div className={`grid gap-5 ${gridColsClass}`}>
                {compareQuery.data.grounds.map((entry) => (
                  <ComparisonColumn
                    key={entry.groundId}
                    entry={entry}
                    isWinner={
                      compareQuery.data?.winnerGroundId === entry.groundId
                    }
                    windowsEntry={windowsMap[entry.groundId]}
                    auditLinkQuery={auditLinkQuery}
                  />
                ))}
              </div>
            </>
          )}
        </>
      )}
    </div>
  );
}
