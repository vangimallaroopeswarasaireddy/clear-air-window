import { Clock, CloudSun, WifiOff } from "lucide-react";
import type { FreshnessTier, SourceType } from "../../types/api";
import { describeFreshnessBadge } from "../../lib/freshness";

interface FreshnessBadgeProps {
  tier: FreshnessTier;
  sourceType?: SourceType;
  observedAtUtc?: string | null;
}

export function FreshnessBadge({
  tier,
  sourceType,
  observedAtUtc,
}: FreshnessBadgeProps) {
  const cfg = describeFreshnessBadge(tier, sourceType, observedAtUtc);
  const Icon =
    cfg.kind === "model_fallback" || cfg.kind === "model_forecast"
      ? CloudSun
      : cfg.kind === "unavailable" || cfg.kind === "missing_observation"
        ? WifiOff
        : Clock;

  return (
    <span
      title={cfg.title}
      className={`inline-flex items-center gap-1 rounded-md border px-2.5 py-0.5 text-xs font-medium whitespace-nowrap ${cfg.classes}`}
    >
      <Icon className="h-3 w-3 shrink-0" aria-hidden="true" />
      <span>{cfg.label}</span>
    </span>
  );
}
