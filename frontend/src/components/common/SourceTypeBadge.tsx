import { CloudSun, Radio, WifiOff } from "lucide-react";
import type { SourceType } from "../../types/api";

interface SourceTypeBadgeProps {
  sourceType: SourceType;
}

const SOURCE_CONFIG: Record<
  SourceType,
  { label: string; classes: string; icon: typeof Radio; title: string }
> = {
  ground_station: {
    label: "Ground Station (OpenAQ)",
    classes: "bg-teal-50 text-teal-800 border-teal-200",
    icon: Radio,
    title: "Derived from physical ground-station observations via OpenAQ v3.",
  },
  model_forecast: {
    label: "Model Forecast (CAMS ~45 km)",
    classes: "bg-indigo-50 text-indigo-800 border-indigo-200",
    icon: CloudSun,
    title: "Open-Meteo CAMS Global (~45 km grid) forecast — not a local ground station.",
  },
  model_fallback: {
    label: "Model Fallback (CAMS ~45 km)",
    classes: "bg-amber-50 text-amber-900 border-amber-200",
    icon: CloudSun,
    title: "No nearby ground station available; falling back to Open-Meteo CAMS ~45 km model grid.",
  },
  unavailable: {
    label: "Source Unavailable",
    classes: "bg-slate-100 text-slate-600 border-slate-300",
    icon: WifiOff,
    title: "No ground observations or model forecasts are stored yet.",
  },
};

export function SourceTypeBadge({ sourceType }: SourceTypeBadgeProps) {
  const cfg = SOURCE_CONFIG[sourceType];
  const Icon = cfg.icon;
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-xs font-medium whitespace-nowrap ${cfg.classes}`}
      title={cfg.title}
    >
      <Icon className="h-3 w-3 shrink-0" aria-hidden="true" />
      <span>{cfg.label}</span>
    </span>
  );
}
