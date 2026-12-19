import { AlertOctagon } from "lucide-react";
import type { ConfidenceBreakdown } from "../../types/api";

interface FactorBreakdownBarsProps {
  breakdown: ConfidenceBreakdown;
  disagreementFlag?: boolean;
}

interface FactorRow {
  key: string;
  label: string;
  value: number;
  max: number;
  barClass: string;
}

export function FactorBreakdownBars({
  breakdown,
  disagreementFlag = false,
}: FactorBreakdownBarsProps) {
  const positiveFactors: FactorRow[] = [
    {
      key: "proximity",
      label: "Proximity (P)",
      value: breakdown.proximity,
      max: 35,
      barClass: "bg-forest-800",
    },
    {
      key: "freshness",
      label: "Freshness (F)",
      value: breakdown.freshness,
      max: 35,
      barClass: "bg-sky-accent",
    },
    {
      key: "completeness",
      label: "Completeness (M)",
      value: breakdown.completeness,
      max: 15,
      barClass: "bg-sage-600",
    },
    {
      key: "reliability",
      label: "Source Reliability (R)",
      value: breakdown.reliability,
      max: 15,
      barClass: "bg-forest-600",
    },
  ];

  const penaltyAbs = Math.min(15, Math.abs(breakdown.disagreementPenalty));
  const penaltyPct = Math.min(100, Math.max(0, (penaltyAbs / 15) * 100));

  return (
    <div className="space-y-2.5">
      {positiveFactors.map((factor) => {
        const pct = Math.min(
          100,
          Math.max(0, (factor.value / factor.max) * 100),
        );
        return (
          <div key={factor.key} className="space-y-1">
            <div className="flex items-center justify-between text-xs">
              <span className="font-medium text-ink-700">{factor.label}</span>
              <span className="font-mono font-semibold text-ink-900 tabular-nums">
                {factor.value.toFixed(1)} / {factor.max}
              </span>
            </div>
            <div
              role="progressbar"
              aria-label={factor.label}
              aria-valuemin={0}
              aria-valuemax={factor.max}
              aria-valuenow={Number(factor.value.toFixed(1))}
              className="h-2 w-full overflow-hidden rounded-full bg-surface-muted"
            >
              <div
                className={`h-full rounded-full transition-all ${factor.barClass}`}
                style={{ width: `${pct}%` }}
              />
            </div>
          </div>
        );
      })}

      {/* Disagreement Penalty (0 to -15) */}
      <div className="space-y-1">
        <div className="flex items-center justify-between text-xs">
          <span className="font-medium text-ink-700">
            Disagreement Penalty (D_pen)
          </span>
          <span
            className={`font-mono font-semibold tabular-nums ${
              penaltyAbs > 0 ? "text-rose-700" : "text-ink-600"
            }`}
          >
            {breakdown.disagreementPenalty.toFixed(1)} / -15
          </span>
        </div>
        <div
          role="progressbar"
          aria-label="Disagreement penalty magnitude"
          aria-valuemin={0}
          aria-valuemax={15}
          aria-valuenow={Number(penaltyAbs.toFixed(1))}
          className="h-2 w-full overflow-hidden rounded-full bg-surface-muted"
        >
          <div
            className="h-full rounded-full bg-rose-600 transition-all"
            style={{ width: `${penaltyPct}%` }}
          />
        </div>
        {disagreementFlag && (
          <p className="text-[11px] font-medium text-rose-700">
            Nearby stations report conflicting PM2.5 readings; additional
            verification recommended.
          </p>
        )}
      </div>

      {/* Active Hard Caps */}
      {breakdown.activeCaps.length > 0 && (
        <div className="mt-2 rounded-lg border border-amber-300 bg-amber-50 p-2.5">
          <div className="flex items-center gap-1.5 text-xs font-semibold text-amber-950">
            <AlertOctagon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>Active Confidence Hard Cap(s)</span>
          </div>
          <div className="mt-1.5 flex flex-wrap gap-1.5">
            {breakdown.activeCaps.map((cap) => (
              <span
                key={cap}
                className="rounded border border-amber-300 bg-surface px-2 py-0.5 font-mono text-[11px] font-medium text-amber-950"
              >
                {cap}
              </span>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
