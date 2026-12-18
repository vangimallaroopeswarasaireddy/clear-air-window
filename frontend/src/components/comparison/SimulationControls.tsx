import { Clock, FlaskConical, Radio, RotateCcw } from "lucide-react";
import type { ContributorStation } from "../../types/api";

interface SimulationControlsProps {
  ageOffsetMins: number;
  onAgeOffsetChange: (mins: number) => void;
  staleStationIds: string[];
  onToggleStaleStation: (stationId: string) => void;
  availableStations: ContributorStation[];
  onReset: () => void;
}

const AGE_PRESETS: { label: string; mins: number }[] = [
  { label: "Live (0m)", mins: 0 },
  { label: "+1 hr (+60m)", mins: 60 },
  { label: "+3 hrs (+180m)", mins: 180 },
  { label: "Simulate Stale +4 hrs (+240m)", mins: 240 },
  { label: "+7 hrs (+420m · Expired Cap)", mins: 420 },
];

export function SimulationControls({
  ageOffsetMins,
  onAgeOffsetChange,
  staleStationIds,
  onToggleStaleStation,
  availableStations,
  onReset,
}: SimulationControlsProps) {
  const isSimActive = ageOffsetMins > 0 || staleStationIds.length > 0;
  const isFourHourPreset = ageOffsetMins === 240;

  return (
    <section className="rounded-xl border border-stone-border bg-surface p-4 shadow-[0_1px_2px_rgba(20,58,47,0.04)] sm:p-5">
      <div className="flex flex-col gap-3 md:flex-row md:items-start md:justify-between">
        <div className="min-w-0 flex-1 space-y-1">
          <div className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-amber-900">
            <FlaskConical className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>Stateless Stale-Data Simulation</span>
          </div>
          <p className="text-xs text-ink-600">
            Test how older readings or offline stations downgrade confidence and
            shift recommendations via query parameters — stored DynamoDB records
            remain untouched.
          </p>
        </div>

        <div className="flex shrink-0 flex-wrap items-center gap-2 md:flex-nowrap">
          <button
            type="button"
            onClick={() => onAgeOffsetChange(isFourHourPreset ? 0 : 240)}
            aria-pressed={isFourHourPreset}
            className={`inline-flex min-h-[38px] shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg border px-3 py-1.5 text-xs font-semibold transition-colors sm:min-h-0 ${
              isFourHourPreset
                ? "border-amber-700 bg-amber-700 text-white"
                : "border-amber-300 bg-amber-50 text-amber-950 hover:bg-amber-100"
            }`}
          >
            <Clock className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span className="whitespace-nowrap">
              {isFourHourPreset
                ? "Active: Simulate Stale +4 hrs"
                : "Simulate Stale (+4 hrs)"}
            </span>
          </button>

          {isSimActive && (
            <button
              type="button"
              onClick={onReset}
              className="inline-flex min-h-[38px] shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg border border-stone-strong bg-surface px-3 py-1.5 text-xs font-semibold text-ink-900 transition-colors hover:bg-surface-muted/70 sm:min-h-0"
            >
              <RotateCcw className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span className="whitespace-nowrap">Reset</span>
            </button>
          )}
        </div>
      </div>

      <div className="mt-4 grid grid-cols-1 gap-4 border-t border-stone-border pt-4 lg:grid-cols-2">
        {/* Age Offset Presets */}
        <div className="space-y-2">
          <p className="text-xs font-semibold text-ink-700">
            Observation Age Offset
          </p>
          <div className="flex flex-wrap gap-1.5">
            {AGE_PRESETS.map((preset) => {
              const selected = ageOffsetMins === preset.mins;
              return (
                <button
                  key={preset.mins}
                  type="button"
                  onClick={() => onAgeOffsetChange(preset.mins)}
                  aria-pressed={selected}
                  className={`min-h-[38px] rounded-lg border px-2.5 py-1.5 text-xs font-medium transition-colors sm:min-h-0 sm:py-1 ${
                    selected
                      ? "border-forest-800 bg-forest-800 text-white"
                      : "border-stone-border bg-canvas/80 text-ink-700 hover:bg-surface-muted"
                  }`}
                >
                  {preset.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Per-Station Stale / Offline Simulation */}
        <div className="space-y-2">
          <p className="text-xs font-semibold text-ink-700">
            Simulate Specific Station Stale / Offline
          </p>
          {availableStations.length === 0 ? (
            <p className="text-xs text-ink-500">
              No contributing stations returned for the selected grounds yet.
            </p>
          ) : (
            <div className="flex flex-wrap gap-1.5">
              {availableStations.map((st) => {
                const active = staleStationIds.includes(st.stationId);
                return (
                  <button
                    key={st.stationId}
                    type="button"
                    onClick={() => onToggleStaleStation(st.stationId)}
                    aria-pressed={active}
                    className={`inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-medium transition-colors sm:min-h-0 sm:py-1 ${
                      active
                        ? "border-amber-600 bg-amber-100 text-amber-950"
                        : "border-stone-border bg-canvas/80 text-ink-700 hover:bg-surface-muted"
                    }`}
                  >
                    <Radio className="h-3 w-3 shrink-0" aria-hidden="true" />
                    <span>{st.stationName || st.stationId}</span>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
