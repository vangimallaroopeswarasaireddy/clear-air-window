import { Filter, RefreshCw, X } from "lucide-react";
import type { ConfidenceBand } from "../../types/api";

export type ConfidenceFilterValue = "ALL" | ConfidenceBand;

interface GroundFiltersProps {
  cities: string[];
  selectedCity: string;
  onCityChange: (city: string) => void;
  selectedConfidence: ConfidenceFilterValue;
  onConfidenceChange: (band: ConfidenceFilterValue) => void;
  onClearFilters?: () => void;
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
  onClearFilters,
  onRefresh,
  refreshing,
}: GroundFiltersProps) {
  const hasActiveFilter = selectedCity !== "" || selectedConfidence !== "ALL";

  return (
    <div className="flex flex-col gap-3 rounded-xl border border-stone-border bg-surface p-4 shadow-[0_1px_2px_rgba(20,58,47,0.04)] lg:flex-row lg:items-center lg:justify-between">
      <div className="flex flex-wrap items-center gap-3">
        <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-ink-600">
          <Filter className="h-3.5 w-3.5 text-forest-700" aria-hidden="true" />
          <span>Filters:</span>
        </div>

        <label className="flex min-w-0 w-full items-center gap-2 text-xs font-medium text-ink-700 sm:w-auto">
          <span className="sr-only">Filter by city</span>
          <select
            value={selectedCity}
            onChange={(e) => onCityChange(e.target.value)}
            className="min-h-[38px] w-full min-w-0 max-w-full rounded-lg border border-stone-strong bg-surface px-3 py-1.5 text-xs font-medium text-ink-900 focus:border-forest-800 focus:outline-none sm:min-h-0 sm:w-auto"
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
                className={`min-h-[38px] rounded-lg border px-3 py-1.5 text-xs font-semibold transition-colors sm:min-h-0 sm:px-2.5 sm:py-1 ${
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

      <div className="flex flex-wrap items-center gap-2 self-start lg:self-auto">
        {hasActiveFilter && onClearFilters && (
          <button
            type="button"
            onClick={onClearFilters}
            className="inline-flex min-h-[38px] items-center justify-center gap-1 rounded-lg border border-stone-border bg-canvas px-3 py-1.5 text-xs font-semibold text-ink-700 transition-colors hover:bg-surface-muted sm:min-h-0"
          >
            <X className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Clear Filters</span>
          </button>
        )}

        <button
          type="button"
          onClick={onRefresh}
          disabled={refreshing}
          className="inline-flex min-h-[38px] items-center justify-center gap-1.5 whitespace-nowrap rounded-lg border border-stone-strong bg-surface px-3 py-1.5 text-xs font-semibold text-ink-900 transition-colors hover:bg-surface-muted/70 disabled:opacity-60 sm:min-h-0"
        >
          <RefreshCw
            className={`h-3.5 w-3.5 ${refreshing ? "animate-spin" : ""}`}
            aria-hidden="true"
          />
          <span>Refresh Live Data</span>
        </button>
      </div>
    </div>
  );
}
