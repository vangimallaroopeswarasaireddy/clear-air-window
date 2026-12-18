import { FlaskConical, RotateCcw } from "lucide-react";
import type { SimulationState } from "../../types/api";

interface SimulationBannerProps {
  simulation: SimulationState | null | undefined;
  stationNameMap?: Record<string, string>;
  onReset?: () => void;
}

export function SimulationBanner({
  simulation,
  stationNameMap,
  onReset,
}: SimulationBannerProps) {
  if (!simulation?.simulationActive) {
    return null;
  }

  const formattedStaleStations = simulation.staleStationIds.map((id) => {
    const label = stationNameMap?.[id];
    return label ? `${label} (${id})` : id;
  });

  return (
    <div
      role="status"
      className="flex flex-col gap-3 rounded-xl border border-amber-300 bg-amber-50 px-4 py-3 text-amber-950 sm:flex-row sm:items-center sm:justify-between"
    >
      <div className="flex items-start gap-2.5">
        <FlaskConical
          className="mt-0.5 h-5 w-5 shrink-0 text-amber-800"
          aria-hidden="true"
        />
        <div className="space-y-0.5 text-sm">
          <p className="font-display font-semibold tracking-tight">
            {simulation.bannerText ||
              "SIMULATION ACTIVE — STORED DATA UNCHANGED"}
          </p>
          <p className="text-xs text-amber-900">
            Stateless preview parameters applied
            {simulation.ageOffsetMins > 0
              ? ` · Age offset: +${simulation.ageOffsetMins} min`
              : ""}
            {formattedStaleStations.length > 0
              ? ` · Simulated stale/offline stations: ${formattedStaleStations.join(", ")}`
              : ""}
            . Backend storage is untouched.
          </p>
        </div>
      </div>

      {onReset && (
        <button
          type="button"
          onClick={onReset}
          className="inline-flex items-center justify-center gap-1.5 self-start rounded-lg border border-amber-400 bg-surface px-3 py-1.5 text-xs font-semibold text-amber-950 transition hover:bg-amber-100 sm:self-center"
        >
          <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
          Reset Simulation
        </button>
      )}
    </div>
  );
}
