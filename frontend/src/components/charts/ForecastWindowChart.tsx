import { useMemo } from "react";
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import type { ForecastWindowsResponse } from "../../types/api";
import {
  formatIstDateTime,
  formatIstTimeRange,
  formatPm25,
} from "../../lib/format";
import { CpcbBandBadge } from "../common/CpcbBandBadge";
import { SourceTypeBadge } from "../common/SourceTypeBadge";
import { EmptyStateCard } from "../common/StateCard";

interface ForecastWindowChartProps {
  windows: ForecastWindowsResponse;
}

interface ForecastChartDatum {
  timeLabel: string;
  targetHourUtc: string;
  pm25: number | null;
  band: string;
}

const HOUR_FORMAT = new Intl.DateTimeFormat("en-IN", {
  timeZone: "Asia/Kolkata",
  day: "2-digit",
  month: "short",
  hour: "2-digit",
  hour12: true,
});

function formatHourAxis(iso: string): string {
  const date = new Date(iso);
  return Number.isNaN(date.getTime()) ? iso : HOUR_FORMAT.format(date);
}

export function ForecastWindowChart({ windows }: ForecastWindowChartProps) {
  const chartData = useMemo<ForecastChartDatum[]>(() => {
    return [...windows.hourly]
      .sort(
        (a, b) =>
          new Date(a.targetHourUtc).getTime() -
          new Date(b.targetHourUtc).getTime(),
      )
      .map((pt) => ({
        timeLabel: formatHourAxis(pt.targetHourUtc),
        targetHourUtc: pt.targetHourUtc,
        pm25: pt.pm25,
        band: pt.indicativeCpcbBand?.band ?? "N/A",
      }));
  }, [windows.hourly]);

  if (chartData.length === 0) {
    return (
      <EmptyStateCard
        title="No CAMS hourly forecast points available"
        description={`No Open-Meteo CAMS forecast records are stored yet for the next ${windows.hours} hours on this ground.`}
      />
    );
  }

  return (
    <div className="space-y-4 rounded-xl border border-stone-border bg-surface p-5 shadow-[0_1px_2px_rgba(20,58,47,0.04)]">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
        <div className="space-y-1">
          <h2 className="font-display text-sm font-bold text-ink-900">
            Hourly PM2.5 Model Forecast (Next {windows.hours}h)
          </h2>
          <p className="text-xs text-ink-600">{windows.modelNotice}</p>
        </div>
        <SourceTypeBadge sourceType={windows.sourceType} />
      </div>

      <div
        className="h-72 w-full sm:h-80"
        role="img"
        aria-label={`Area chart of hourly PM2.5 CAMS model forecast for the next ${windows.hours} hours`}
      >
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart
            data={chartData}
            margin={{ top: 10, right: 16, left: 10, bottom: 8 }}
          >
            <CartesianGrid strokeDasharray="3 3" stroke="#e0ddd4" />
            <XAxis
              dataKey="timeLabel"
              tick={{ fontSize: 11, fill: "#4a5652" }}
              minTickGap={32}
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
                  | ForecastChartDatum
                  | undefined;
                if (!row) {
                  return "";
                }
                return `Forecast valid: ${formatIstDateTime(row.targetHourUtc)} · Indicative CPCB: ${row.band}`;
              }}
              formatter={(value: number | string) => [
                typeof value === "number" ? `${value.toFixed(1)} µg/m³` : value,
                "Forecast PM2.5 (CAMS ~45 km)",
              ]}
            />
            <Area
              type="monotone"
              dataKey="pm25"
              stroke="#245b7a"
              strokeWidth={2}
              fill="#eaf2f7"
              fillOpacity={0.9}
            />
          </AreaChart>
        </ResponsiveContainer>
      </div>

      {windows.rankedSlots.length > 0 && (
        <div className="space-y-2 border-t border-stone-border pt-3">
          <p className="text-xs font-semibold text-ink-700">
            Top Ranked {windows.slotLengthHrs}-Hour Forecast Slots (Model
            Guidance)
          </p>
          <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
            {windows.rankedSlots.slice(0, 3).map((slot) => (
              <div
                key={`fc-slot-${slot.rank}-${slot.slotStartUtc}`}
                className="space-y-1.5 rounded-lg border border-sky-border bg-sky-tint/45 p-3 text-xs"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="rounded bg-sky-tint px-2 py-0.5 font-mono font-semibold text-sky-accent">
                    Rank #{slot.rank}
                  </span>
                  <span className="font-mono font-semibold text-ink-900 tabular-nums">
                    {formatPm25(slot.meanPm25)}
                  </span>
                </div>
                <p className="font-mono text-[11px] font-medium text-ink-900 tabular-nums">
                  {formatIstTimeRange(slot.slotStartUtc, slot.slotEndUtc)}
                </p>
                <CpcbBandBadge cpcb={slot.indicativeCpcbBand} />
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
