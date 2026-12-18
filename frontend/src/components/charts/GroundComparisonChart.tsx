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
import { EmptyStateCard } from "../common/StateCard";

interface GroundComparisonChartProps {
  grounds: GroundItem[];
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
          name: g.name.length > 18 ? `${g.name.slice(0, 17)}…` : g.name,
          fullName: `${g.name} (${g.city})`,
          pm25: g.latestSnapshot?.estimatedPm25 ?? 0,
        })),
    [grounds],
  );

  const confidenceData = useMemo(
    () =>
      grounds
        .filter((g) => g.latestSnapshot !== null)
        .map((g) => ({
          name: g.name.length > 18 ? `${g.name.slice(0, 17)}…` : g.name,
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

  return (
    <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
      {/* Pollution Axis */}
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
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={pm25Data}
                margin={{ top: 8, right: 12, left: 0, bottom: 8 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="#e0ddd4" />
                <XAxis
                  dataKey="name"
                  tick={{ fontSize: 11, fill: "#4a5652" }}
                  interval={0}
                />
                <YAxis tick={{ fontSize: 11, fill: "#4a5652" }} width={44} />
                <Tooltip
                  labelFormatter={(_label, payload) =>
                    (payload?.[0]?.payload as { fullName?: string } | undefined)
                      ?.fullName ?? ""
                  }
                  formatter={(value: number | string) => [
                    typeof value === "number"
                      ? `${value.toFixed(1)} µg/m³`
                      : value,
                    "Estimated PM2.5",
                  ]}
                />
                <Bar dataKey="pm25" fill="#174035" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        )}
      </div>

      {/* Evidence Axis */}
      <div className="space-y-3 rounded-xl border border-stone-border bg-surface p-5 shadow-[0_1px_2px_rgba(20,58,47,0.04)]">
        <div>
          <h2 className="font-display text-sm font-bold text-ink-900">
            Ground-Wise Data Confidence Score (0–100)
          </h2>
          <p className="text-xs text-ink-600">
            Evidence axis only — completely decoupled from pollution severity.
          </p>
        </div>
        <div className="h-64 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart
              data={confidenceData}
              margin={{ top: 8, right: 12, left: 0, bottom: 8 }}
            >
              <CartesianGrid strokeDasharray="3 3" stroke="#e0ddd4" />
              <XAxis
                dataKey="name"
                tick={{ fontSize: 11, fill: "#4a5652" }}
                interval={0}
              />
              <YAxis
                domain={[0, 100]}
                tick={{ fontSize: 11, fill: "#4a5652" }}
                width={38}
              />
              <Tooltip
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
                radius={[6, 6, 0, 0]}
              />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>
    </div>
  );
}
