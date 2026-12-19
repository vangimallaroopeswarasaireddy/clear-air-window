import { useEffect, useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { Info, PlusCircle, RefreshCw } from "lucide-react";
import {
  getForecastWindows,
  getForecastWindowsPath,
  getObservationHistory,
  getObservationHistoryPath,
} from "../lib/api";
import { formatConcentration, formatIstDateTime } from "../lib/format";
import { useApiResource } from "../hooks/useApiResource";
import { useGrounds } from "../hooks/useGrounds";
import { Button, ButtonLink } from "../components/common/Button";
import { PageHeader } from "../components/common/PageHeader";
import {
  EmptyStateCard,
  ErrorStateCard,
  LoadingCard,
} from "../components/common/StateCard";
import { HistoryTrendChart } from "../components/charts/HistoryTrendChart";
import { ForecastWindowChart } from "../components/charts/ForecastWindowChart";
import { GroundComparisonChart } from "../components/charts/GroundComparisonChart";

const HISTORY_WINDOWS = [
  { label: "6h", hours: 6 },
  { label: "24h", hours: 24 },
  { label: "72h (3d)", hours: 72 },
  { label: "168h (7d)", hours: 168 },
] as const;

const FORECAST_HORIZONS = [
  { label: "24h", hours: 24 },
  { label: "48h", hours: 48 },
  { label: "72h", hours: 72 },
] as const;

export function AnalyticsPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const [historyHours, setHistoryHours] = useState<number>(24);
  const [forecastHours, setForecastHours] = useState<number>(48);

  const groundsQuery = useGrounds();
  const grounds = useMemo(
    () => groundsQuery.data?.grounds ?? [],
    [groundsQuery.data],
  );

  const selectedGroundId = searchParams.get("groundId") ?? "";
  const [invalidGroundNotice, setInvalidGroundNotice] = useState<string | null>(
    null,
  );

  useEffect(() => {
    const first = grounds[0];
    if (!first) {
      return;
    }
    const matchesExisting = grounds.some(
      (g) => g.groundId === selectedGroundId,
    );
    if (!selectedGroundId || !matchesExisting) {
      if (selectedGroundId && !matchesExisting) {
        setInvalidGroundNotice(
          `Ground "${selectedGroundId}" was not found. Showing ${first.name} instead.`,
        );
      } else {
        setInvalidGroundNotice(null);
      }
      const next = new URLSearchParams(searchParams);
      next.set("groundId", first.groundId);
      setSearchParams(next, { replace: true });
    }
  }, [grounds, selectedGroundId, searchParams, setSearchParams]);

  const selectedGround = useMemo(
    () => grounds.find((g) => g.groundId === selectedGroundId) ?? null,
    [grounds, selectedGroundId],
  );

  const handleGroundChange = (groundId: string) => {
    setInvalidGroundNotice(null);
    const next = new URLSearchParams(searchParams);
    next.set("groundId", groundId);
    setSearchParams(next, { replace: true });
  };

  const historyQuery = useApiResource(
    (signal, { forceRefresh }) =>
      getObservationHistory(selectedGroundId, historyHours, signal, {
        forceRefresh,
      }),
    [selectedGroundId, historyHours],
    Boolean(selectedGround),
    {
      cachePath: selectedGround
        ? getObservationHistoryPath(selectedGroundId, historyHours)
        : null,
    },
  );

  const windowsQuery = useApiResource(
    (signal, { forceRefresh }) =>
      getForecastWindows(
        selectedGroundId,
        { hours: forecastHours, slotLengthHrs: 2, forceRefresh },
        signal,
      ),
    [selectedGroundId, forecastHours],
    Boolean(selectedGround),
    {
      cachePath: selectedGround
        ? getForecastWindowsPath(selectedGroundId, {
            hours: forecastHours,
            slotLengthHrs: 2,
          })
        : null,
    },
  );

  const { recentHistoryRows, gasOnlyCount } = useMemo(() => {
    const points = historyQuery.data?.points ?? [];
    const particulate = points.filter(
      (pt) => pt.pm25 !== null || pt.pm10 !== null,
    );
    const sorted = [...particulate]
      .sort(
        (a, b) =>
          new Date(b.observedAtUtc).getTime() -
          new Date(a.observedAtUtc).getTime(),
      )
      .slice(0, 50);
    return {
      recentHistoryRows: sorted,
      gasOnlyCount: points.length - particulate.length,
    };
  }, [historyQuery.data]);

  const handleRefresh = () => {
    groundsQuery.refetch();
    historyQuery.refetch();
    windowsQuery.refetch();
  };

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Trends, Forecasts & Comparisons"
        title="Environmental Analytics"
        description="Explore real ingested PM2.5/PM10 observation history, Open-Meteo CAMS hourly model forecasts (~45 km grid), and ground-wise concentration vs. confidence charts."
        actions={
          <Button variant="secondary" size="sm" onClick={handleRefresh}>
            <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Refresh</span>
          </Button>
        }
      />

      <div className="flex items-start gap-2.5 rounded-xl border border-sky-border bg-sky-tint/65 px-4 py-3 text-xs text-ink-900">
        <Info
          className="mt-0.5 h-4 w-4 shrink-0 text-sky-accent"
          aria-hidden="true"
        />
        <p className="leading-relaxed">
          <strong>Zero synthetic history:</strong> Historical trend charts plot
          only immutable real observations stored by the scheduled ingestion
          pipeline. When insufficient history exists, an honest empty state is
          shown. Model forecasts are plotted separately from ground-station
          measurements.
        </p>
      </div>

      {invalidGroundNotice && (
        <div
          role="status"
          className="rounded-lg border border-amber-300 bg-amber-50 px-4 py-2.5 text-xs font-medium text-amber-950"
        >
          {invalidGroundNotice}
        </div>
      )}

      {groundsQuery.loading && !groundsQuery.data && (
        <LoadingCard message="Loading campus grounds for analytics..." />
      )}

      {groundsQuery.error && (
        <ErrorStateCard
          title="Unable to load campus grounds"
          error={groundsQuery.error}
          onRetry={groundsQuery.refetch}
        />
      )}

      {groundsQuery.data && grounds.length === 0 && (
        <EmptyStateCard
          title="No active campus grounds available for analytics"
          description="Register or seed campus grounds and run the ingestion pipeline to view real observation trends, CAMS forecasts, and ground-wise comparison charts."
          action={
            <ButtonLink to="/admin" variant="primary" size="sm">
              <PlusCircle className="h-4 w-4" aria-hidden="true" />
              <span>Open Admin &amp; Operations</span>
            </ButtonLink>
          }
        />
      )}

      {groundsQuery.data && grounds.length > 0 && (
        <>
          <div className="flex flex-col gap-3 rounded-xl border border-stone-border bg-surface p-4 shadow-[0_1px_2px_rgba(20,58,47,0.04)] lg:flex-row lg:flex-wrap lg:items-center lg:justify-between">
            <label className="flex min-w-0 w-full flex-col gap-1.5 text-xs font-semibold text-ink-700 sm:w-auto sm:flex-row sm:items-center sm:gap-2">
              <span className="shrink-0">Ground:</span>
              <select
                value={selectedGroundId}
                onChange={(e) => handleGroundChange(e.target.value)}
                className="min-h-[40px] w-full min-w-0 max-w-full rounded-lg border border-stone-strong bg-surface px-3 py-2 text-xs font-medium text-ink-900 focus:border-forest-800 focus:outline-none sm:min-h-0 sm:w-auto sm:max-w-[340px] sm:py-1.5"
              >
                {grounds.map((g) => (
                  <option key={g.groundId} value={g.groundId}>
                    {g.name} ({g.city})
                  </option>
                ))}
              </select>
            </label>

            <div className="flex flex-wrap items-center gap-4">
              <div
                role="group"
                aria-label="History time window"
                className="flex flex-wrap items-center gap-1.5 text-xs font-semibold text-ink-700"
              >
                <span>History:</span>
                {HISTORY_WINDOWS.map((opt) => (
                  <button
                    key={opt.hours}
                    type="button"
                    onClick={() => setHistoryHours(opt.hours)}
                    aria-pressed={historyHours === opt.hours}
                    className={`min-h-[38px] rounded-lg border px-3 py-1.5 text-xs font-semibold transition-colors sm:min-h-0 sm:px-2.5 sm:py-1 ${
                      historyHours === opt.hours
                        ? "border-forest-800 bg-forest-800 text-white"
                        : "border-stone-border bg-canvas/80 text-ink-700 hover:bg-surface-muted"
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>

              <div
                role="group"
                aria-label="Forecast horizon"
                className="flex flex-wrap items-center gap-1.5 text-xs font-semibold text-ink-700"
              >
                <span>Forecast:</span>
                {FORECAST_HORIZONS.map((opt) => (
                  <button
                    key={opt.hours}
                    type="button"
                    onClick={() => setForecastHours(opt.hours)}
                    aria-pressed={forecastHours === opt.hours}
                    className={`min-h-[38px] rounded-lg border px-3 py-1.5 text-xs font-semibold transition-colors sm:min-h-0 sm:px-2.5 sm:py-1 ${
                      forecastHours === opt.hours
                        ? "border-sky-accent bg-sky-accent text-white"
                        : "border-stone-border bg-canvas/80 text-ink-700 hover:bg-surface-muted"
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {historyQuery.loading && !historyQuery.data && (
            <LoadingCard message="Loading real observation history from /v1/grounds/{id}/observations/history..." />
          )}
          {historyQuery.error && (
            <ErrorStateCard
              title="Unable to load observation history"
              error={historyQuery.error}
              onRetry={historyQuery.refetch}
            />
          )}
          {historyQuery.data &&
            (historyQuery.loading ||
            historyQuery.data.groundId !== selectedGroundId ||
            historyQuery.data.hours !== historyHours ? (
              <LoadingCard message="Updating observation history..." />
            ) : (
              <HistoryTrendChart history={historyQuery.data} />
            ))}

          {windowsQuery.loading && !windowsQuery.data && (
            <LoadingCard message="Loading Open-Meteo CAMS forecast windows..." />
          )}
          {windowsQuery.error && (
            <ErrorStateCard
              title="Unable to load forecast windows"
              error={windowsQuery.error}
              onRetry={windowsQuery.refetch}
            />
          )}
          {windowsQuery.data &&
            (windowsQuery.loading ||
            windowsQuery.data.groundId !== selectedGroundId ||
            windowsQuery.data.hours !== forecastHours ? (
              <LoadingCard message="Updating CAMS forecast windows..." />
            ) : (
              <ForecastWindowChart windows={windowsQuery.data} />
            ))}

          <GroundComparisonChart grounds={grounds} />

          {!historyQuery.loading &&
            historyQuery.data?.groundId === selectedGroundId &&
            historyQuery.data?.hours === historyHours &&
            historyQuery.data?.hasRealHistory &&
            recentHistoryRows.length > 0 && (
              <section className="rounded-xl border border-stone-border bg-surface p-5 shadow-[0_1px_2px_rgba(20,58,47,0.04)]">
                <h2 className="font-display text-sm font-bold text-ink-900">
                  Observation History Records ({recentHistoryRows.length})
                </h2>
                <p className="mt-0.5 text-xs text-ink-600">
                  Displaying the most recent {recentHistoryRows.length} ingested
                  particulate readings (newest first) with separate observation
                  and retrieval timestamps
                  {gasOnlyCount > 0
                    ? ` (${gasOnlyCount} gas-only poll${gasOnlyCount === 1 ? "" : "s"} without PM2.5/PM10 omitted).`
                    : "."}
                </p>

                <div className="mt-3 overflow-x-auto">
                  <table className="min-w-full divide-y divide-stone-border text-left text-xs">
                    <thead className="bg-surface-muted/70 font-semibold uppercase tracking-wide text-ink-600">
                      <tr>
                        <th scope="col" className="px-3 py-2.5">Station</th>
                        <th scope="col" className="px-3 py-2.5">Observed (IST)</th>
                        <th scope="col" className="px-3 py-2.5">Ingested (IST)</th>
                        <th scope="col" className="px-3 py-2.5">PM2.5</th>
                        <th scope="col" className="px-3 py-2.5">PM10</th>
                        <th scope="col" className="px-3 py-2.5">Flags</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-stone-border/70 bg-surface text-ink-700">
                      {recentHistoryRows.map((pt, idx) => (
                        <tr
                          key={`${pt.stationId}-${pt.observedAtUtc}-${idx}`}
                        >
                          <td className="px-3 py-2 whitespace-nowrap">
                            <p className="font-semibold text-ink-900">
                              {pt.stationName || pt.stationId}
                            </p>
                            <p className="text-[11px] text-ink-500">
                              {pt.provider}
                            </p>
                          </td>
                          <td className="font-mono px-3 py-2 whitespace-nowrap tabular-nums">
                            {formatIstDateTime(pt.observedAtUtc)}
                          </td>
                          <td className="font-mono px-3 py-2 whitespace-nowrap text-ink-500 tabular-nums">
                            {formatIstDateTime(pt.ingestedAtUtc)}
                          </td>
                          <td className="font-mono px-3 py-2 font-semibold whitespace-nowrap text-ink-900 tabular-nums">
                            {formatConcentration(pt.pm25)}
                          </td>
                          <td className="font-mono px-3 py-2 whitespace-nowrap tabular-nums">
                            {formatConcentration(pt.pm10)}
                          </td>
                          <td className="px-3 py-2 whitespace-nowrap">
                            {pt.anomalyFlags.length > 0 ? (
                              <span className="rounded bg-amber-100 px-2 py-0.5 font-mono text-[10px] font-semibold text-amber-900">
                                {pt.anomalyFlags.join(", ")}
                              </span>
                            ) : (
                              <span className="text-ink-500">None</span>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </section>
            )}
        </>
      )}
    </div>
  );
}
