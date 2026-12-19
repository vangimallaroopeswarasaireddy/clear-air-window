import { useMemo } from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import type { GroundItem } from "../../types/api";
import { describeSourceShortLabel } from "../../lib/freshness";
import { EmptyStateCard } from "../common/StateCard";

interface GroundComparisonChartProps {
  grounds: GroundItem[];
}

function shortenGroundLabel(name: string): string {
  if (name.length <= 20) {
    return name;
  }
  return `${name.slice(0, 19).trimEnd()}…`;
}

export function GroundComparisonChart({ grounds }: GroundComparisonChartProps) {
  const pm25Data = useMemo(
    () =>
      grounds
        .filter(
          (g) =>
            g.latestSnapshot?.estimatedPm25 !== null &&
            g.latestSnapshot?.estimatedPm25 !== undefined,
        )
        .map((g) => ({
          name: shortenGroundLabel(g.name),
          fullName: `${g.name} (${g.city})`,
          sourceLabel: g.latestSnapshot
            ? describeSourceShortLabel(g.latestSnapshot.sourceType)
            : "Source Unavailable",
          pm25: g.latestSnapshot?.estimatedPm25 ?? 0,
        })),
    [grounds],
  );

  const confidenceData = useMemo(
    () =>
      grounds
        .filter((g) => g.latestSnapshot !== null)
        .map((g) => ({
          name: shortenGroundLabel(g.name),
          fullName: `${g.name} (${g.city})`,
          confidenceScore: g.latestSnapshot?.confidenceScore ?? 0,
        })),
    [grounds],
  );

  if (pm25Data.length === 0 && confidenceData.length === 0) {
    return (
      <EmptyStateCard
        title="No ground-wise comparison snapshots available yet"
        description="Once the ingestion pipeline writes latest snapshots for registered grounds, side-by-side PM2.5 and Data Confidence bar charts will appear here."
      />
    );
  }

  const pm25ChartHeight = Math.max(220, pm25Data.length * 56 + 44);
  const confidenceChartHeight = Math.max(220, confidenceData.length * 56 + 44);

  return (
    <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
      {/* Pollution Axis (Horizontal bars so ground labels never overlap on mobile) */}
      <div className="space-y-3 rounded-xl border border-stone-border bg-surface p-5 shadow-[0_1px_2px_rgba(20,58,47,0.04)]">
        <div>
          <h2 className="font-display text-sm font-bold text-ink-900">
            Ground-Wise Estimated PM2.5 (µg/m³)
          </h2>
          <p className="text-xs text-ink-600">
            Pollution axis only — lower values indicate lower estimated
            particulate concentration.
          </p>
        </div>
        {pm25Data.length === 0 ? (
          <p className="py-10 text-center text-xs text-ink-500">
            No PM2.5 estimates recorded in current snapshots.
          </p>
        ) : (
          <div style={{ height: pm25ChartHeight }} className="w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                layout="vertical"
                data={pm25Data}
                margin={{ top: 8, right: 20, left: 4, bottom: 18 }}
              >
                <CartesianGrid
                  strokeDasharray="3 3"
                  stroke="#e0ddd4"
                  horizontal={false}
                />
                <XAxis
                  type="number"
                  tick={{ fontSize: 11, fill: "#4a5652" }}
                  label={{
                    value: "PM2.5 (µg/m³)",
                    position: "insideBottom",
                    offset: -10,
                    fontSize: 11,
                    fill: "#57635e",
                  }}
                />
                <YAxis
                  type="category"
                  dataKey="name"
                  width={126}
                  tick={{ fontSize: 11, fill: "#34403c" }}
                  interval={0}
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
                      | { fullName?: string; sourceLabel?: string }
                      | undefined;
                    if (!row?.fullName) {
                      return "";
                    }
                    return row.sourceLabel
                      ? `${row.fullName} · ${row.sourceLabel}`
                      : row.fullName;
                  }}
                  formatter={(value: number | string) => [
                    typeof value === "number"
                      ? `${value.toFixed(1)} µg/m³`
                      : value,
                    "Estimated PM2.5",
                  ]}
                />
                <Bar
                  dataKey="pm25"
                  fill="#174035"
                  radius={[0, 6, 6, 0]}
                  barSize={24}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        )}
      </div>

      {/* Evidence Axis (Horizontal bars so ground labels never overlap on mobile) */}
      <div className="space-y-3 rounded-xl border border-stone-border bg-surface p-5 shadow-[0_1px_2px_rgba(20,58,47,0.04)]">
        <div>
          <h2 className="font-display text-sm font-bold text-ink-900">
            Ground-Wise Data Confidence Score (0–100)
          </h2>
          <p className="text-xs text-ink-600">
            Evidence axis only — completely decoupled from pollution severity.
          </p>
        </div>
        <div style={{ height: confidenceChartHeight }} className="w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart
              layout="vertical"
              data={confidenceData}
              margin={{ top: 8, right: 20, left: 4, bottom: 18 }}
            >
              <CartesianGrid
                strokeDasharray="3 3"
                stroke="#e0ddd4"
                horizontal={false}
              />
              <XAxis
                type="number"
                domain={[0, 100]}
                tick={{ fontSize: 11, fill: "#4a5652" }}
                label={{
                  value: "Confidence Score (0–100)",
                  position: "insideBottom",
                  offset: -10,
                  fontSize: 11,
                  fill: "#57635e",
                }}
              />
              <YAxis
                type="category"
                dataKey="name"
                width={126}
                tick={{ fontSize: 11, fill: "#34403c" }}
                interval={0}
              />
              <Tooltip
                contentStyle={{
                  borderRadius: "0.75rem",
                  borderColor: "#cbc6ba",
                  backgroundColor: "#ffffff",
                  fontSize: "12px",
                }}
                labelFormatter={(_label, payload) =>
                  (payload?.[0]?.payload as { fullName?: string } | undefined)
                    ?.fullName ?? ""
                }
                formatter={(value: number | string) => [
                  `${value} / 100`,
                  "Confidence Score",
                ]}
              />
              <Bar
                dataKey="confidenceScore"
                fill="#245b7a"
                radius={[0, 6, 6, 0]}
                barSize={24}
              />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>
    </div>
  );
}
