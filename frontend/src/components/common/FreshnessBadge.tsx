import { Clock } from "lucide-react";
import type { FreshnessTier } from "../../types/api";

interface FreshnessBadgeProps {
  tier: FreshnessTier;
}

const TIER_CONFIG: Record<FreshnessTier, { label: string; classes: string }> = {
  VERY_FRESH: {
    label: "Very Fresh (≤30m)",
    classes: "bg-sage-100 text-forest-900 border-sage-200",
  },
  FRESH: {
    label: "Fresh (30–60m)",
    classes: "bg-sage-50 text-forest-800 border-sage-200",
  },
  AGING: {
    label: "Aging (1–3h)",
    classes: "bg-sky-tint text-sky-accent border-sky-border",
  },
  STALE: {
    label: "Stale (3–6h)",
    classes: "bg-amber-50 text-amber-900 border-amber-300",
  },
  EXPIRED: {
    label: "Expired (>6h / None)",
    classes: "bg-surface-muted text-ink-600 border-stone-strong",
  },
};

export function FreshnessBadge({ tier }: FreshnessBadgeProps) {
  const cfg = TIER_CONFIG[tier];
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-md border px-2.5 py-0.5 text-xs font-medium whitespace-nowrap ${cfg.classes}`}
    >
      <Clock className="h-3 w-3 shrink-0" aria-hidden="true" />
      <span>{cfg.label}</span>
    </span>
  );
}
