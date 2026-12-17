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
    return windows.hourly.map((pt) => ({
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
    <div className="space-y-4 rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
        <div className="space-y-1">
          <h2 className="text-sm font-bold text-slate-900">
            Hourly PM2.5 Model Forecast (Next {windows.hours}h)
          </h2>
          <p className="text-xs text-slate-600">{windows.modelNotice}</p>
        </div>
        <SourceTypeBadge sourceType="model_forecast" />
      </div>

      <div className="h-72 w-full sm:h-80">
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart
            data={chartData}
            margin={{ top: 10, right: 16, left: 0, bottom: 8 }}
          >
            <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
            <XAxis
              dataKey="timeLabel"
              tick={{ fontSize: 11, fill: "#475569" }}
              minTickGap={32}
            />
            <YAxis
              tick={{ fontSize: 11, fill: "#475569" }}
              width={46}
              unit=" µg"
            />
            <Tooltip
              contentStyle={{
                borderRadius: "0.75rem",
                borderColor: "#cbd5e1",
                fontSize: "12px",
              }}
              labelFormatter={(_label, payload) => {
                const row = payload?.[0]?.payload as
                  | ForecastChartDatum
                  | undefined;
                if (!row) {
                  return "";
                }
                return `${formatIstDateTime(row.targetHourUtc)} · Indicative CPCB: ${row.band}`;
              }}
              formatter={(value: number | string) => [
                typeof value === "number" ? `${value.toFixed(1)} µg/m³` : value,
                "Forecast PM2.5 (CAMS ~45 km)",
              ]}
            />
            <Area
              type="monotone"
              dataKey="pm25"
              stroke="#4f46e5"
              strokeWidth={2}
              fill="#e0e7ff"
              fillOpacity={0.75}
              connectNulls
            />
          </AreaChart>
        </ResponsiveContainer>
      </div>

      {windows.rankedSlots.length > 0 && (
        <div className="space-y-2 border-t border-slate-100 pt-3">
          <p className="text-xs font-semibold text-slate-700">
            Top Ranked {windows.slotLengthHrs}-Hour Forecast Slots (Model
            Guidance)
          </p>
          <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
            {windows.rankedSlots.slice(0, 3).map((slot) => (
              <div
                key={`fc-slot-${slot.rank}-${slot.slotStartUtc}`}
                className="space-y-1.5 rounded-lg border border-indigo-100 bg-indigo-50/40 p-3 text-xs"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="rounded bg-indigo-100 px-2 py-0.5 font-bold text-indigo-900">
                    Rank #{slot.rank}
                  </span>
                  <span className="font-semibold text-slate-900 tabular-nums">
                    {formatPm25(slot.meanPm25)}
                  </span>
                </div>
                <p className="font-medium text-slate-800 tabular-nums">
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
