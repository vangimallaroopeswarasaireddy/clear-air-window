import { AlertCircle, CheckCircle2, HelpCircle } from "lucide-react";
import type { VerdictCode } from "../../types/api";

interface VerdictBadgeProps {
  verdict: VerdictCode;
  label?: string;
}

const VERDICT_CONFIG: Record<
  VerdictCode,
  { fallbackLabel: string; classes: string; icon: typeof CheckCircle2 }
> = {
  MORE_FAVOURABLE: {
    fallbackLabel: "More favourable based on available evidence",
    classes: "bg-emerald-50 text-emerald-900 border-emerald-200",
    icon: CheckCircle2,
  },
  CAUTION: {
    fallbackLabel: "Caution: additional verification recommended",
    classes: "bg-amber-50 text-amber-950 border-amber-300",
    icon: AlertCircle,
  },
  INSUFFICIENT: {
    fallbackLabel: "Insufficient reliable data",
    classes: "bg-slate-100 text-slate-800 border-slate-300",
    icon: HelpCircle,
  },
};

export function VerdictBadge({ verdict, label }: VerdictBadgeProps) {
  const cfg = VERDICT_CONFIG[verdict];
  const Icon = cfg.icon;
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1 text-xs font-semibold ${cfg.classes}`}
    >
      <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
      <span>{label || cfg.fallbackLabel}</span>
    </span>
  );
}
