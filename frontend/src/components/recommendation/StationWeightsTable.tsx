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
    <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
      <div className="mb-3 flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h3 className="text-sm font-bold text-slate-900">
            Contributing Station Weights — {groundName}
          </h3>
          <p className="text-xs text-slate-600">
            Inverse-distance and exponential recency weights used for the PM2.5
            estimate (never fed into the confidence score).
          </p>
        </div>
        <span className="text-xs font-medium text-slate-500">
          {contributors.length} station(s)
        </span>
      </div>

      {contributors.length === 0 ? (
        <div className="rounded-lg border border-dashed border-slate-300 bg-slate-50 p-4 text-xs text-slate-600">
          No contributing ground stations are currently linked or reporting for{" "}
          <strong>{groundName}</strong>.
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-slate-200 text-left text-xs">
            <thead className="bg-slate-50 font-semibold uppercase tracking-wide text-slate-600">
              <tr>
                <th className="px-3 py-2.5">Station</th>
                <th className="px-3 py-2.5">Type</th>
                <th className="px-3 py-2.5">Distance</th>
                <th className="px-3 py-2.5">PM2.5</th>
                <th className="px-3 py-2.5">Weight Share</th>
                <th className="px-3 py-2.5">Freshness</th>
                <th className="px-3 py-2.5">Observed / Ingested</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 bg-white text-slate-700">
              {contributors.map((st) => (
                <tr key={st.stationId}>
                  <td className="px-3 py-2.5">
                    <p className="font-semibold text-slate-900">
                      {st.stationName || st.stationId}
                    </p>
                    <p className="text-[11px] text-slate-500">
                      {st.provider}
                      {st.owner ? ` · ${st.owner}` : ""} ·{" "}
                      <span className="font-mono">{st.stationId}</span>
                    </p>
                    {st.simulatedStale && (
                      <span className="mt-1 inline-block rounded bg-amber-100 px-1.5 py-0.5 text-[10px] font-semibold text-amber-900">
                        SIMULATED STALE
                      </span>
                    )}
                  </td>
                  <td className="px-3 py-2.5 whitespace-nowrap">
                    {st.isMonitor ? (
                      <span className="rounded bg-teal-50 px-2 py-0.5 font-medium text-teal-800">
                        Reference Monitor
                      </span>
                    ) : (
                      <span className="rounded bg-slate-100 px-2 py-0.5 font-medium text-slate-700">
                        Stationary Sensor
                      </span>
                    )}
                  </td>
                  <td className="px-3 py-2.5 whitespace-nowrap tabular-nums">
                    {formatDistanceKm(st.distanceKm)}
                  </td>
                  <td className="px-3 py-2.5 font-semibold whitespace-nowrap text-slate-900 tabular-nums">
                    {formatPm25(st.pm25)}
                  </td>
                  <td className="px-3 py-2.5 whitespace-nowrap tabular-nums">
                    <span className="font-semibold text-teal-800">
                      {formatWeightPercent(st.weightShare)}
                    </span>
                  </td>
                  <td className="px-3 py-2.5 whitespace-nowrap">
                    <div className="space-y-1">
                      <FreshnessBadge tier={st.status} />
                      <p className="text-[11px] text-slate-500 tabular-nums">
                        Age: {formatAgeMinutes(st.ageMins)}
                      </p>
                    </div>
                  </td>
                  <td className="px-3 py-2.5 whitespace-nowrap text-[11px] tabular-nums">
                    <p className="text-slate-800">
                      Obs: {formatIstDateTime(st.observedAtUtc)}
                    </p>
                    <p className="text-slate-500">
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
