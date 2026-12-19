import type { ContributorStation } from "../../types/api";
import {
  formatAgeMinutes,
  formatDistanceKm,
  formatIstDateTime,
  formatPm25,
  formatWeightPercent,
} from "../../lib/format";
import { FreshnessBadge } from "../common/FreshnessBadge";

interface StationWeightsTableProps {
  groundName: string;
  contributors: ContributorStation[];
}

export function StationWeightsTable({
  groundName,
  contributors,
}: StationWeightsTableProps) {
  return (
    <section className="rounded-xl border border-stone-border bg-surface p-5 shadow-[0_1px_2px_rgba(20,58,47,0.04)]">
      <div className="mb-3 flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h3 className="font-display text-sm font-bold text-ink-900">
            Contributing Station Weights — {groundName}
          </h3>
          <p className="text-xs text-ink-600">
            Inverse-distance and exponential recency weights used for the PM2.5
            estimate (never fed into the confidence score).
          </p>
        </div>
        <span className="font-mono text-xs font-medium text-ink-500">
          {contributors.length} station(s)
        </span>
      </div>

      {contributors.length === 0 ? (
        <div className="rounded-lg border border-dashed border-stone-strong bg-canvas/75 p-4 text-xs text-ink-600">
          No contributing ground stations are currently linked or reporting for{" "}
          <strong className="font-semibold text-ink-900">{groundName}</strong>.
        </div>
      ) : (
        <div className="overflow-x-auto rounded-lg border border-stone-border">
          <table className="min-w-full divide-y divide-stone-border text-left text-xs">
            <thead className="bg-canvas font-semibold uppercase tracking-wide text-ink-500">
              <tr>
                <th scope="col" className="px-3.5 py-2.5">Station</th>
                <th scope="col" className="px-3.5 py-2.5">Type</th>
                <th scope="col" className="px-3.5 py-2.5">Distance</th>
                <th scope="col" className="px-3.5 py-2.5">PM2.5</th>
                <th scope="col" className="px-3.5 py-2.5">Weight Share</th>
                <th scope="col" className="px-3.5 py-2.5">Freshness</th>
                <th scope="col" className="px-3.5 py-2.5">Observed / Ingested</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-stone-border/70 bg-surface text-ink-700">
              {contributors.map((st) => (
                <tr key={st.stationId} className="transition-colors hover:bg-canvas/60">
                  <td className="px-3.5 py-2.5">
                    <p className="font-semibold text-ink-900">
                      {st.stationName || st.stationId}
                    </p>
                    <p className="text-[11px] text-ink-500">
                      {st.provider}
                      {st.owner ? ` · ${st.owner}` : ""} ·{" "}
                      <span className="font-mono">{st.stationId}</span>
                    </p>
                    {st.simulatedStale && (
                      <span className="mt-1 inline-block rounded border border-amber-300 bg-amber-100 px-1.5 py-0.5 text-[10px] font-semibold text-amber-900">
                        SIMULATED STALE
                      </span>
                    )}
                  </td>
                  <td className="px-3.5 py-2.5 whitespace-nowrap">
                    {st.isMonitor ? (
                      <span className="rounded-md border border-sage-200 bg-sage-50 px-2 py-0.5 font-medium text-forest-800">
                        Reference Monitor
                      </span>
                    ) : (
                      <span className="rounded-md border border-stone-border bg-canvas px-2 py-0.5 font-medium text-ink-700">
                        Stationary Sensor
                      </span>
                    )}
                  </td>
                  <td className="px-3.5 py-2.5 font-mono whitespace-nowrap tabular-nums">
                    {formatDistanceKm(st.distanceKm)}
                  </td>
                  <td className="px-3.5 py-2.5 font-mono font-semibold whitespace-nowrap text-ink-900 tabular-nums">
                    {formatPm25(st.pm25)}
                  </td>
                  <td className="px-3.5 py-2.5 font-mono whitespace-nowrap tabular-nums">
                    <span className="font-semibold text-forest-800">
                      {formatWeightPercent(st.weightShare)}
                    </span>
                  </td>
                  <td className="px-3.5 py-2.5 whitespace-nowrap">
                    <div className="space-y-1">
                      <FreshnessBadge
                        tier={st.status}
                        sourceType="ground_station"
                        observedAtUtc={st.observedAtUtc}
                      />
                      <p className="font-mono text-[11px] text-ink-500 tabular-nums">
                        Age: {formatAgeMinutes(st.ageMins)}
                      </p>
                    </div>
                  </td>
                  <td className="px-3.5 py-2.5 whitespace-nowrap font-mono text-[11px] tabular-nums">
                    <p className="text-ink-900">
                      Obs: {formatIstDateTime(st.observedAtUtc)}
                    </p>
                    <p className="text-ink-500">
                      Ing: {formatIstDateTime(st.ingestedAtUtc)}
                    </p>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
