import { useEffect, useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { Info, PlusCircle, RefreshCw } from "lucide-react";
import { getForecastWindows, getObservationHistory } from "../lib/api";
import { formatConcentration, formatIstDateTime } from "../lib/format";
import { useApiResource } from "../hooks/useApiResource";
import { useGrounds } from "../hooks/useGrounds";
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

  useEffect(() => {
    const first = grounds[0];
    if (!selectedGroundId && first) {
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
    const next = new URLSearchParams(searchParams);
    next.set("groundId", groundId);
    setSearchParams(next, { replace: true });
  };

  const historyQuery = useApiResource(
    (signal) => getObservationHistory(selectedGroundId, historyHours, signal),
    [selectedGroundId, historyHours],
    Boolean(selectedGround),
  );

  const windowsQuery = useApiResource(
    (signal) =>
      getForecastWindows(
        selectedGroundId,
        { hours: forecastHours, slotLengthHrs: 2 },
        signal,
      ),
    [selectedGroundId, forecastHours],
    Boolean(selectedGround),
  );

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
          <button
            type="button"
            onClick={handleRefresh}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-50"
          >
            <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
            Refresh
          </button>
        }
      />

      <div className="flex items-start gap-2.5 rounded-xl border border-sky-200 bg-sky-50/70 px-4 py-3 text-xs text-sky-950">
        <Info className="mt-0.5 h-4 w-4 shrink-0 text-sky-700" aria-hidden="true" />
        <p className="leading-relaxed">
          <strong>Zero synthetic history:</strong> Historical trend charts plot
          only immutable real observations stored by the ingestion pipeline (
          <code className="font-mono text-[11px]">hasRealHistory</code>). When
          insufficient history exists, an honest empty state is shown. Model
          forecasts are plotted separately from ground-station measurements.
        </p>
      </div>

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
            <Link
              to="/admin"
              className="inline-flex items-center gap-1.5 rounded-lg bg-teal-700 px-4 py-2 text-xs font-semibold text-white transition hover:bg-teal-800"
            >
              <PlusCircle className="h-4 w-4" aria-hidden="true" />
              Open Admin &amp; Operations
            </Link>
          }
        />
      )}

      {groundsQuery.data && grounds.length > 0 && (
        <>
          {/* Filter Controls */}
          <div className="flex flex-col gap-3 rounded-xl border border-slate-200 bg-white p-4 shadow-xs lg:flex-row lg:flex-wrap lg:items-center lg:justify-between">
            <label className="flex flex-wrap items-center gap-2 text-xs font-semibold text-slate-700">
              <span>Ground:</span>
              <select
                value={selectedGroundId}
                onChange={(e) => handleGroundChange(e.target.value)}
                className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-900 focus:border-teal-600 focus:outline-none"
              >
                {grounds.map((g) => (
                  <option key={g.groundId} value={g.groundId}>
                    {g.name} ({g.city})
                  </option>
                ))}
              </select>
            </label>

            <div className="flex flex-wrap items-center gap-4">
              <div className="flex flex-wrap items-center gap-1.5 text-xs font-semibold text-slate-700">
                <span>History:</span>
                {HISTORY_WINDOWS.map((opt) => (
                  <button
                    key={opt.hours}
                    type="button"
                    onClick={() => setHistoryHours(opt.hours)}
                    className={`rounded-lg border px-2.5 py-1 text-xs font-semibold transition ${
                      historyHours === opt.hours
                        ? "border-teal-700 bg-teal-700 text-white"
                        : "border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100"
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>

              <div className="flex flex-wrap items-center gap-1.5 text-xs font-semibold text-slate-700">
                <span>Forecast:</span>
                {FORECAST_HORIZONS.map((opt) => (
                  <button
                    key={opt.hours}
                    type="button"
                    onClick={() => setForecastHours(opt.hours)}
                    className={`rounded-lg border px-2.5 py-1 text-xs font-semibold transition ${
                      forecastHours === opt.hours
                        ? "border-indigo-700 bg-indigo-700 text-white"
                        : "border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100"
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* 1. Real Historical Trend */}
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
          {historyQuery.data && (
            <HistoryTrendChart history={historyQuery.data} />
          )}

          {/* 2. Forecast Visualization */}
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
          {windowsQuery.data && (
            <ForecastWindowChart windows={windowsQuery.data} />
          )}

          {/* 3. Ground-Wise Comparison (Decoupled Charts) */}
          <GroundComparisonChart grounds={grounds} />

          {/* 4. Raw Observation History Table (only when real history exists) */}
          {historyQuery.data?.hasRealHistory &&
            historyQuery.data.points.length > 0 && (
              <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
                <h2 className="text-sm font-bold text-slate-900">
                  Observation History Records ({historyQuery.data.count})
                </h2>
                <p className="mt-0.5 text-xs text-slate-600">
                  Displaying the most recent{" "}
                  {Math.min(50, historyQuery.data.points.length)} ingested rows
                  with separate observation and retrieval timestamps.
                </p>

                <div className="mt-3 overflow-x-auto">
                  <table className="min-w-full divide-y divide-slate-200 text-left text-xs">
                    <thead className="bg-slate-50 font-semibold uppercase tracking-wide text-slate-600">
                      <tr>
                        <th className="px-3 py-2.5">Station</th>
                        <th className="px-3 py-2.5">Observed (IST)</th>
                        <th className="px-3 py-2.5">Ingested (IST)</th>
                        <th className="px-3 py-2.5">PM2.5</th>
                        <th className="px-3 py-2.5">PM10</th>
                        <th className="px-3 py-2.5">Flags</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 bg-white text-slate-700">
                      {historyQuery.data.points.slice(0, 50).map((pt, idx) => (
                        <tr
                          key={`${pt.stationId}-${pt.observedAtUtc}-${idx}`}
                        >
                          <td className="px-3 py-2 whitespace-nowrap">
                            <p className="font-semibold text-slate-900">
                              {pt.stationName || pt.stationId}
                            </p>
                            <p className="text-[11px] text-slate-500">
                              {pt.provider}
                            </p>
                          </td>
                          <td className="px-3 py-2 whitespace-nowrap tabular-nums">
                            {formatIstDateTime(pt.observedAtUtc)}
                          </td>
                          <td className="px-3 py-2 whitespace-nowrap text-slate-500 tabular-nums">
                            {formatIstDateTime(pt.ingestedAtUtc)}
                          </td>
                          <td className="px-3 py-2 font-semibold whitespace-nowrap tabular-nums">
                            {formatConcentration(pt.pm25)}
                          </td>
                          <td className="px-3 py-2 whitespace-nowrap tabular-nums">
                            {formatConcentration(pt.pm10)}
                          </td>
                          <td className="px-3 py-2 whitespace-nowrap">
                            {pt.anomalyFlags.length > 0 ? (
                              <span className="rounded bg-amber-100 px-2 py-0.5 font-mono text-[10px] font-semibold text-amber-900">
                                {pt.anomalyFlags.join(", ")}
                              </span>
                            ) : (
                              <span className="text-slate-400">None</span>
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
