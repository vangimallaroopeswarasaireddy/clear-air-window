import { useMemo } from "react";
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

interface HistoryChartDatum {
  timeLabel: string;
  observedAtUtc: string;
  ingestedAtUtc: string;
  stationLabel: string;
  pm25: number | null;
  pm10: number | null;
}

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
  const chartData = useMemo<HistoryChartDatum[]>(() => {
    const sorted = [...history.points].sort(
      (a, b) =>
        new Date(a.observedAtUtc).getTime() -
        new Date(b.observedAtUtc).getTime(),
    );
    return sorted.map((pt) => ({
      timeLabel: formatAxisTime(pt.observedAtUtc),
      observedAtUtc: pt.observedAtUtc,
      ingestedAtUtc: pt.ingestedAtUtc,
      stationLabel: pt.stationName || pt.stationId,
      pm25: pt.pm25,
      pm10: pt.pm10,
    }));
  }, [history.points]);

  const hasPm10 = useMemo(
    () => chartData.some((d) => d.pm10 !== null),
    [chartData],
  );

  if (!history.hasRealHistory || chartData.length === 0) {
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
      <div className="flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="font-display text-sm font-bold text-ink-900">
            Real Ingested Particulate Trend (Last {history.hours}h)
          </h2>
          <p className="text-xs text-ink-600">
            Raw concentrations in µg/m³ plotted by source observation timestamp (
            <code className="font-mono text-[11px]">observedAtUtc</code>).{" "}
            {history.count} record(s).
          </p>
        </div>
        <span className="self-start rounded-md border border-sage-200 bg-sage-50 px-2.5 py-0.5 text-[11px] font-semibold text-forest-800 sm:self-auto">
          Verified Ground Observations Only
        </span>
      </div>

      <div className="h-72 w-full sm:h-80">
        <ResponsiveContainer width="100%" height="100%">
          <LineChart
            data={chartData}
            margin={{ top: 10, right: 16, left: 0, bottom: 8 }}
          >
            <CartesianGrid strokeDasharray="3 3" stroke="#e0ddd4" />
            <XAxis
              dataKey="timeLabel"
              tick={{ fontSize: 11, fill: "#4a5652" }}
              minTickGap={28}
            />
            <YAxis
              tick={{ fontSize: 11, fill: "#4a5652" }}
              width={46}
              unit=" µg"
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
                  | HistoryChartDatum
                  | undefined;
                if (!row) {
                  return "";
                }
                return `${row.stationLabel} · Obs: ${formatIstDateTime(row.observedAtUtc)}`;
              }}
              formatter={(value: number | string, name: string) => [
                typeof value === "number" ? `${value.toFixed(1)} µg/m³` : value,
                name,
              ]}
            />
            <Legend wrapperStyle={{ fontSize: "12px" }} />
            <Line
              type="monotone"
              dataKey="pm25"
              name="PM2.5 (µg/m³)"
              stroke="#174035"
              strokeWidth={2.5}
              dot={{ r: 3 }}
              activeDot={{ r: 5 }}
              connectNulls
            />
            {hasPm10 && (
              <Line
                type="monotone"
                dataKey="pm10"
                name="PM10 (µg/m³)"
                stroke="#245b7a"
                strokeWidth={2}
                strokeDasharray="5 5"
                dot={false}
                connectNulls
              />
            )}
          </LineChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}
