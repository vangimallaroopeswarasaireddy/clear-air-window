import { Check } from "lucide-react";
import type { GroundItem } from "../../types/api";

interface GroundSelectorProps {
  grounds: GroundItem[];
  selectedIds: string[];
  onToggleGround: (groundId: string) => void;
  minSelect?: number;
  maxSelect?: number;
  title?: string;
  description?: string;
  endpointLabel?: string;
}

export function GroundSelector({
  grounds,
  selectedIds,
  onToggleGround,
  minSelect = 2,
  maxSelect = 4,
  title = "Select Grounds to Compare",
  description,
  endpointLabel = "/v1/compare",
}: GroundSelectorProps) {
  const validCount = selectedIds.filter((id) =>
    grounds.some((g) => g.groundId === id),
  ).length;
  const resolvedDescription =
    description ??
    `Choose between ${minSelect} and ${maxSelect} campus grounds for side-by-side decoupled evaluation.`;

  return (
    <section className="rounded-xl border border-stone-border bg-surface p-4 shadow-[0_1px_2px_rgba(20,58,47,0.04)] sm:p-5">
      <div className="flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="font-display text-sm font-bold text-ink-900">
            {title}
          </h2>
          <p className="text-xs text-ink-600">{resolvedDescription}</p>
        </div>
        <span className="mt-1 inline-flex items-center self-start rounded-md border border-stone-border bg-surface-muted px-2.5 py-1 font-mono text-xs font-semibold text-ink-700 tabular-nums sm:mt-0 sm:self-auto">
          Selected: {validCount} / {maxSelect}
        </span>
      </div>

      <div className="mt-3.5 flex flex-wrap gap-2">
        {grounds.map((ground) => {
          const isSelected = selectedIds.includes(ground.groundId);
          const disableAdd = !isSelected && validCount >= maxSelect;

          return (
            <button
              key={ground.groundId}
              type="button"
              onClick={() => onToggleGround(ground.groundId)}
              disabled={disableAdd}
              aria-pressed={isSelected}
              className={`inline-flex min-h-[38px] items-center gap-2 rounded-lg border px-3 py-2 text-left text-xs font-semibold transition-colors ${
                isSelected
                  ? "border-forest-800 bg-sage-100 text-forest-950"
                  : "border-stone-border bg-canvas/75 text-ink-700 hover:bg-surface-muted disabled:cursor-not-allowed disabled:opacity-50"
              }`}
            >
              <span
                className={`flex h-4 w-4 shrink-0 items-center justify-center rounded border ${
                  isSelected
                    ? "border-forest-800 bg-forest-800 text-white"
                    : "border-stone-strong bg-surface"
                }`}
              >
                {isSelected && <Check className="h-3 w-3" aria-hidden="true" />}
              </span>
              <span>
                {ground.name}{" "}
                <span className="font-normal text-ink-500">
                  ({ground.city})
                </span>
              </span>
            </button>
          );
        })}
      </div>

      {validCount < minSelect && (
        <p className="mt-2.5 text-xs font-medium text-amber-900">
          Select at least {minSelect}{" "}
          {minSelect === 1 ? "ground" : "grounds"} to run{" "}
          <code className="font-mono">{endpointLabel}</code>.
        </p>
      )}
    </section>
  );
}
