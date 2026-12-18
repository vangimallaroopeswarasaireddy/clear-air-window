import { Filter, RefreshCw } from "lucide-react";
import type { ConfidenceBand } from "../../types/api";

export type ConfidenceFilterValue = "ALL" | ConfidenceBand;

interface GroundFiltersProps {
  cities: string[];
  selectedCity: string;
  onCityChange: (city: string) => void;
  selectedConfidence: ConfidenceFilterValue;
  onConfidenceChange: (band: ConfidenceFilterValue) => void;
  onRefresh: () => void;
  refreshing: boolean;
}

const CONFIDENCE_OPTIONS: { value: ConfidenceFilterValue; label: string }[] = [
  { value: "ALL", label: "All Confidence" },
  { value: "HIGH", label: "High" },
  { value: "MEDIUM", label: "Medium" },
  { value: "LOW", label: "Low" },
  { value: "INSUFFICIENT", label: "Insufficient" },
];

export function GroundFilters({
  cities,
  selectedCity,
  onCityChange,
  selectedConfidence,
  onConfidenceChange,
  onRefresh,
  refreshing,
}: GroundFiltersProps) {
  return (
    <div className="flex flex-col gap-3 rounded-xl border border-stone-border bg-surface p-4 shadow-[0_1px_2px_rgba(20,58,47,0.04)] lg:flex-row lg:items-center lg:justify-between">
      <div className="flex flex-wrap items-center gap-3">
        <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-ink-600">
          <Filter className="h-3.5 w-3.5 text-forest-700" aria-hidden="true" />
          <span>Filters:</span>
        </div>

        <label className="flex items-center gap-2 text-xs font-medium text-ink-700">
          <span className="sr-only">Filter by city</span>
          <select
            value={selectedCity}
            onChange={(e) => onCityChange(e.target.value)}
            className="rounded-lg border border-stone-strong bg-surface px-3 py-1.5 text-xs font-medium text-ink-900 focus:border-forest-800 focus:outline-none"
          >
            <option value="">All Cities</option>
            {cities.map((city) => (
              <option key={city} value={city}>
                {city}
              </option>
            ))}
          </select>
        </label>

        <div
          role="group"
          aria-label="Filter by confidence band"
          className="flex flex-wrap items-center gap-1.5"
        >
          {CONFIDENCE_OPTIONS.map((opt) => {
            const active = selectedConfidence === opt.value;
            return (
              <button
                key={opt.value}
                type="button"
                onClick={() => onConfidenceChange(opt.value)}
                aria-pressed={active}
                className={`rounded-lg border px-2.5 py-1 text-xs font-semibold transition-colors ${
                  active
                    ? "border-forest-800 bg-forest-800 text-white"
                    : "border-stone-border bg-canvas/80 text-ink-700 hover:bg-surface-muted"
                }`}
              >
                {opt.label}
              </button>
            );
          })}
        </div>
      </div>

      <button
        type="button"
        onClick={onRefresh}
        disabled={refreshing}
        className="inline-flex items-center justify-center gap-1.5 self-start rounded-lg border border-stone-strong bg-surface px-3 py-1.5 text-xs font-semibold text-ink-900 transition-colors hover:bg-surface-muted/70 disabled:opacity-60 lg:self-auto"
      >
        <RefreshCw
          className={`h-3.5 w-3.5 ${refreshing ? "animate-spin" : ""}`}
          aria-hidden="true"
        />
        Refresh Live Data
      </button>
    </div>
  );
}
