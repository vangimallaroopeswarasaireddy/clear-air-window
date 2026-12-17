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
    <div className="flex flex-col gap-3 rounded-xl border border-slate-200 bg-white p-4 shadow-xs lg:flex-row lg:items-center lg:justify-between">
      <div className="flex flex-wrap items-center gap-3">
        <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600">
          <Filter className="h-3.5 w-3.5 text-teal-700" aria-hidden="true" />
          <span>Filters:</span>
        </div>

        <label className="flex items-center gap-2 text-xs font-medium text-slate-700">
          <span className="sr-only">Filter by city</span>
          <select
            value={selectedCity}
            onChange={(e) => onCityChange(e.target.value)}
            className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-800 focus:border-teal-600 focus:outline-none"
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
          className="flex flex-wrap items-center gap-1"
        >
          {CONFIDENCE_OPTIONS.map((opt) => {
            const active = selectedConfidence === opt.value;
            return (
              <button
                key={opt.value}
                type="button"
                onClick={() => onConfidenceChange(opt.value)}
                className={`rounded-lg border px-2.5 py-1 text-xs font-semibold transition ${
                  active
                    ? "border-teal-700 bg-teal-700 text-white"
                    : "border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100"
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
        className="inline-flex items-center justify-center gap-1.5 self-start rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 disabled:opacity-60 lg:self-auto"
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
