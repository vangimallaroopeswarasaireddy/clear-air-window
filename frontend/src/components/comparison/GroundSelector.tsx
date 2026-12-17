import { Check } from "lucide-react";
import type { GroundItem } from "../../types/api";

interface GroundSelectorProps {
  grounds: GroundItem[];
  selectedIds: string[];
  onToggleGround: (groundId: string) => void;
  minSelect?: number;
  maxSelect?: number;
}

export function GroundSelector({
  grounds,
  selectedIds,
  onToggleGround,
  minSelect = 2,
  maxSelect = 4,
}: GroundSelectorProps) {
  return (
    <section className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs sm:p-5">
      <div className="flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-sm font-bold text-slate-900">
            Select Grounds to Compare
          </h2>
          <p className="text-xs text-slate-600">
            Choose between {minSelect} and {maxSelect} campus grounds for
            side-by-side decoupled evaluation.
          </p>
        </div>
        <span className="mt-1 inline-flex items-center self-start rounded-full bg-slate-100 px-2.5 py-1 text-xs font-semibold text-slate-700 tabular-nums sm:mt-0 sm:self-auto">
          Selected: {selectedIds.length} / {maxSelect}
        </span>
      </div>

      <div className="mt-3.5 flex flex-wrap gap-2">
        {grounds.map((ground) => {
          const isSelected = selectedIds.includes(ground.groundId);
          const disableAdd = !isSelected && selectedIds.length >= maxSelect;

          return (
            <button
              key={ground.groundId}
              type="button"
              onClick={() => onToggleGround(ground.groundId)}
              disabled={disableAdd}
              aria-pressed={isSelected}
              className={`inline-flex items-center gap-2 rounded-lg border px-3 py-2 text-left text-xs font-semibold transition ${
                isSelected
                  ? "border-teal-700 bg-teal-50 text-teal-900"
                  : "border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-50"
              }`}
            >
              <span
                className={`flex h-4 w-4 items-center justify-center rounded border ${
                  isSelected
                    ? "border-teal-700 bg-teal-700 text-white"
                    : "border-slate-300 bg-white"
                }`}
              >
                {isSelected && <Check className="h-3 w-3" aria-hidden="true" />}
              </span>
              <span>
                {ground.name}{" "}
                <span className="font-normal text-slate-500">
                  ({ground.city})
                </span>
              </span>
            </button>
          );
        })}
      </div>

      {selectedIds.length < minSelect && (
        <p className="mt-2.5 text-xs font-medium text-amber-800">
          Select at least {minSelect} grounds to run `/v1/compare`.
        </p>
      )}
    </section>
  );
}
