import { Clock } from "lucide-react";
import type { FreshnessTier } from "../../types/api";

interface FreshnessBadgeProps {
  tier: FreshnessTier;
}

const TIER_CONFIG: Record<FreshnessTier, { label: string; classes: string }> = {
  VERY_FRESH: {
    label: "Very Fresh (≤30m)",
    classes: "bg-emerald-50 text-emerald-800 border-emerald-200",
  },
  FRESH: {
    label: "Fresh (30–60m)",
    classes: "bg-teal-50 text-teal-800 border-teal-200",
  },
  AGING: {
    label: "Aging (1–3h)",
    classes: "bg-sky-50 text-sky-800 border-sky-200",
  },
  STALE: {
    label: "Stale (3–6h)",
    classes: "bg-amber-50 text-amber-900 border-amber-200",
  },
  EXPIRED: {
    label: "Expired (>6h / None)",
    classes: "bg-slate-100 text-slate-700 border-slate-300",
  },
};

export function FreshnessBadge({ tier }: FreshnessBadgeProps) {
  const cfg = TIER_CONFIG[tier];
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-medium whitespace-nowrap ${cfg.classes}`}
    >
      <Clock className="h-3 w-3 shrink-0" aria-hidden="true" />
      <span>{cfg.label}</span>
    </span>
  );
}
