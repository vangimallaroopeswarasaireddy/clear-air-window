import {
  AlertTriangle,
  HelpCircle,
  ShieldCheck,
  SignalMedium,
} from "lucide-react";
import type { ConfidenceBand } from "../../types/api";

interface ConfidenceBadgeProps {
  band: ConfidenceBand;
  score?: number;
  size?: "sm" | "md";
}

const BAND_STYLES: Record<
  ConfidenceBand,
  { label: string; classes: string; icon: typeof ShieldCheck }
> = {
  HIGH: {
    label: "High Confidence",
    classes: "bg-emerald-50 text-emerald-800 border-emerald-200",
    icon: ShieldCheck,
  },
  MEDIUM: {
    label: "Medium Confidence",
    classes: "bg-sky-50 text-sky-800 border-sky-200",
    icon: SignalMedium,
  },
  LOW: {
    label: "Low Confidence",
    classes: "bg-amber-50 text-amber-900 border-amber-200",
    icon: AlertTriangle,
  },
  INSUFFICIENT: {
    label: "Insufficient Data",
    classes: "bg-slate-100 text-slate-700 border-slate-300",
    icon: HelpCircle,
  },
};

export function ConfidenceBadge({
  band,
  score,
  size = "sm",
}: ConfidenceBadgeProps) {
  const config = BAND_STYLES[band];
  const Icon = config.icon;
  const sizeClass =
    size === "md" ? "px-3 py-1.5 text-xs gap-1.5" : "px-2.5 py-1 text-xs gap-1";

  return (
    <span
      className={`inline-flex items-center rounded-full border font-semibold whitespace-nowrap ${sizeClass} ${config.classes}`}
      title="Data confidence reflects monitoring evidence quality (distance, freshness, completeness, source reliability), independent of pollution severity."
    >
      <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
      <span>{config.label}</span>
      {typeof score === "number" && (
        <span className="tabular-nums opacity-85">({score}/100)</span>
      )}
    </span>
  );
}
