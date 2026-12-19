import { useMemo, useState } from "react";
import {
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import type { ObservationHistoryResponse } from "../../types/api";
import { formatIstDateTime } from "../../lib/format";
import { EmptyStateCard } from "../common/StateCard";

interface HistoryTrendChartProps {
  history: ObservationHistoryResponse;
}

interface StationSeriesMeta {
  stationId: string;
  label: string;
  dataKey: string;
  color: string;
}

const STATION_COLORS = [
  "#174035",
  "#245b7a",
  "#4a7566",
  "#b45309",
  "#6b4c7a",
  "#1f5445",
] as const;

const SHORT_TIME_FORMAT = new Intl.DateTimeFormat("en-IN", {
  timeZone: "Asia/Kolkata",
  day: "2-digit",
  month: "short",
  hour: "2-digit",
  minute: "2-digit",
  hour12: false,
});

function formatAxisTime(iso: string): string {
  const date = new Date(iso);
  return Number.isNaN(date.getTime()) ? iso : SHORT_TIME_FORMAT.format(date);
}

export function HistoryTrendChart({ history }: HistoryTrendChartProps) {
  const [selectedStationId, setSelectedStationId] = useState<string>("ALL");

  // Keep only points that actually contain a PM2.5 or PM10 reading
  const validPoints = useMemo(
    () =>
      history.points.filter(
        (pt) =>
          (pt.pm25 !== null && Number.isFinite(pt.pm25)) ||
          (pt.pm10 !== null && Number.isFinite(pt.pm10)),
      ),
    [history.points],
  );

  // Extract distinct stations; track which ones report finite PM2.5 so
  // multi-station PM2.5 view never renders blank series for PM10-only stations.
  const stations = useMemo<StationSeriesMeta[]>(() => {
    const map = new Map<string, string>();
    for (const pt of validPoints) {
      if (!map.has(pt.stationId)) {
        map.set(pt.stationId, pt.stationName || pt.stationId);
      }
    }
    return Array.from(map.entries()).map(([stationId, label], idx) => ({
      stationId,
      label,
      dataKey: `st_${stationId}`,
      color: STATION_COLORS[idx % STATION_COLORS.length] ?? "#174035",
    }));
  }, [validPoints]);

  const pm25Stations = useMemo<StationSeriesMeta[]>(() => {
    const ids = new Set<string>();
    for (const pt of validPoints) {
      if (pt.pm25 !== null && Number.isFinite(pt.pm25)) {
        ids.add(pt.stationId);
      }
    }
    return stations.filter((s) => ids.has(s.stationId));
  }, [stations, validPoints]);

  const effectiveStationId =
    selectedStationId !== "ALL" &&
    stations.some((s) => s.stationId === selectedStationId)
      ? selectedStationId
      : stations.length === 1
        ? (stations[0]?.stationId ?? "ALL")
        : "ALL";

  const singleStationMode = effectiveStationId !== "ALL";

  // Single-station view: plot both PM2.5 and PM10 for that specific station
  const singleStationData = useMemo(() => {
    if (!singleStationMode) {
      return [];
    }
    return validPoints
      .filter((pt) => pt.stationId === effectiveStationId)
      .sort(
        (a, b) =>
          new Date(a.observedAtUtc).getTime() -
          new Date(b.observedAtUtc).getTime(),
      )
      .map((pt) => ({
        timeLabel: formatAxisTime(pt.observedAtUtc),
        observedAtUtc: pt.observedAtUtc,
        stationLabel: pt.stationName || pt.stationId,
        pm25: pt.pm25,
        pm10: pt.pm10,
      }));
  }, [validPoints, effectiveStationId, singleStationMode]);

  // Multi-station view: group by epoch ms with one separate PM2.5 series per station
  const multiStationData = useMemo(() => {
    if (singleStationMode) {
      return [];
    }
    const byTime = new Map<number, Record<string, string | number | null>>();

    const sorted = [...validPoints].sort(
      (a, b) =>
        new Date(a.observedAtUtc).getTime() -
        new Date(b.observedAtUtc).getTime(),
    );

    for (const pt of sorted) {
      if (pt.pm25 === null || !Number.isFinite(pt.pm25)) {
        continue;
      }
      const key = new Date(pt.observedAtUtc).getTime();
      if (Number.isNaN(key)) {
        continue;
      }
      let row = byTime.get(key);
      if (!row) {
        row = {
          timeLabel: formatAxisTime(pt.observedAtUtc),
          observedAtUtc: pt.observedAtUtc,
        };
        byTime.set(key, row);
      }
      row[`st_${pt.stationId}`] = pt.pm25;
    }

    return Array.from(byTime.values());
  }, [validPoints, singleStationMode]);

  const hasSinglePm10 = useMemo(
    () => singleStationData.some((d) => d.pm10 !== null),
    [singleStationData],
  );

  const activeData = singleStationMode ? singleStationData : multiStationData;

  if (!history.hasRealHistory || validPoints.length === 0) {
    return (
      <EmptyStateCard
        title="No real ingested historical observations available"
        description={
          history.message ||
          `No real station observations were recorded for this ground over the last ${history.hours} hour(s). Clear Air Window never synthesizes or backfills fake historical curves.`
        }
      />
    );
  }

  return (
    <div className="space-y-3 rounded-xl border border-stone-border bg-surface p-5 shadow-[0_1px_2px_rgba(20,58,47,0.04)]">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <h2 className="font-display text-sm font-bold text-ink-900">
            Real Ingested Particulate Trend (Last {history.hours}h)
          </h2>
          <p className="text-xs text-ink-600">
            Raw concentrations in µg/m³ plotted separately by monitoring station
            and source observation time ({validPoints.length} particulate
            reading(s)).
          </p>
        </div>
        <span className="self-start rounded-md border border-sage-200 bg-sage-50 px-2.5 py-0.5 text-[11px] font-semibold text-forest-800 sm:self-auto">
          Verified Ground Observations Only
        </span>
      </div>

      {/* Station Filter Pills when multiple stations report history */}
      {stations.length > 1 && (
        <div
          role="group"
          aria-label="Filter history chart by monitoring station"
          className="flex flex-wrap items-center gap-1.5 border-t border-stone-border/70 pt-2.5"
        >
          <span className="text-[11px] font-semibold text-ink-500">
            Series:
          </span>
          <button
            type="button"
            onClick={() => setSelectedStationId("ALL")}
            aria-pressed={effectiveStationId === "ALL"}
            className={`min-h-[36px] rounded-lg border px-2.5 py-1 text-xs font-semibold transition-colors sm:min-h-0 ${
              effectiveStationId === "ALL"
                ? "border-forest-800 bg-forest-800 text-white"
                : "border-stone-border bg-canvas/80 text-ink-700 hover:bg-surface-muted"
            }`}
          >
            All Stations (PM2.5)
          </button>
          {stations.map((st) => {
            const active = effectiveStationId === st.stationId;
            return (
              <button
                key={st.stationId}
                type="button"
                onClick={() => setSelectedStationId(st.stationId)}
                aria-pressed={active}
                className={`inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs font-medium transition-colors sm:min-h-0 ${
                  active
                    ? "border-forest-800 bg-sage-100 text-forest-950 font-semibold"
                    : "border-stone-border bg-canvas/80 text-ink-700 hover:bg-surface-muted"
                }`}
              >
                <span
                  className="h-2 w-2 shrink-0 rounded-full"
                  style={{ backgroundColor: st.color }}
                  aria-hidden="true"
                />
                <span>{st.label}</span>
              </button>
            );
          })}
        </div>
      )}

      {!singleStationMode && pm25Stations.length === 0 ? (
        <div className="rounded-lg border border-dashed border-stone-strong bg-canvas/75 p-4 text-xs text-ink-600">
          Multiple stations reported PM10-only readings (no finite PM2.5 values)
          in this window. Select an individual station pill above to inspect its
          PM10 trend.
        </div>
      ) : (
        <div
          className="h-72 w-full sm:h-80"
          role="img"
          aria-label={`Line chart of real ingested particulate trend over the last ${history.hours} hours`}
        >
          <ResponsiveContainer width="100%" height="100%">
            <LineChart
              key={singleStationMode ? effectiveStationId : "all-stations"}
              data={activeData}
              margin={{ top: 10, right: 16, left: 10, bottom: 8 }}
            >
              <CartesianGrid strokeDasharray="3 3" stroke="#e0ddd4" />
              <XAxis
                dataKey="timeLabel"
                tick={{ fontSize: 11, fill: "#4a5652" }}
                minTickGap={28}
              />
              <YAxis
                tick={{ fontSize: 11, fill: "#4a5652" }}
                width={52}
                label={{
                  value: "µg/m³",
                  angle: -90,
                  position: "insideLeft",
                  offset: 0,
                  fontSize: 11,
                  fill: "#57635e",
                }}
              />
              <Tooltip
                contentStyle={{
                  borderRadius: "0.75rem",
                  borderColor: "#cbc6ba",
                  backgroundColor: "#ffffff",
                  fontSize: "12px",
                }}
                labelFormatter={(_label, payload) => {
                  const row = payload?.[0]?.payload as
                    | { observedAtUtc?: string; stationLabel?: string }
                    | undefined;
                  if (!row?.observedAtUtc) {
                    return "";
                  }
                  return row.stationLabel
                    ? `${row.stationLabel} · Obs: ${formatIstDateTime(row.observedAtUtc)}`
                    : `Observed: ${formatIstDateTime(row.observedAtUtc)}`;
                }}
                formatter={(value: number | string, name: string) => [
                  typeof value === "number" ? `${value.toFixed(1)} µg/m³` : value,
                  name,
                ]}
              />
              <Legend wrapperStyle={{ fontSize: "11px" }} />

              {singleStationMode && (
                <Line
                  type="monotone"
                  dataKey="pm25"
                  name="PM2.5 (µg/m³)"
                  stroke="#174035"
                  strokeWidth={2.5}
                  dot={{ r: 3 }}
                  activeDot={{ r: 5 }}
                />
              )}
              {singleStationMode && hasSinglePm10 && (
                <Line
                  type="monotone"
                  dataKey="pm10"
                  name="PM10 (µg/m³)"
                  stroke="#245b7a"
                  strokeWidth={2}
                  strokeDasharray="5 5"
                  dot={{ r: 2.5 }}
                  activeDot={{ r: 4 }}
                />
              )}
              {!singleStationMode &&
                pm25Stations.map((st) => (
                  <Line
                    key={st.stationId}
                    type="monotone"
                    dataKey={st.dataKey}
                    name={st.label}
                    stroke={st.color}
                    strokeWidth={2.2}
                    dot={{ r: 3 }}
                    activeDot={{ r: 5 }}
                  />
                ))}
            </LineChart>
          </ResponsiveContainer>
        </div>
      )}
    </div>
  );
}
