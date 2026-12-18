import type { IndicativeCpcbBand } from "../../types/api";

interface CpcbBandBadgeProps {
  cpcb: IndicativeCpcbBand;
  showRange?: boolean;
}

function getCpcbStyle(band: string): string {
  switch (band.toLowerCase()) {
    case "good":
      return "bg-sage-50 text-forest-800 border-sage-200";
    case "satisfactory":
      return "bg-lime-50 text-lime-900 border-lime-200";
    case "moderate":
    case "moderately polluted":
      return "bg-yellow-50 text-yellow-900 border-yellow-300";
    case "poor":
      return "bg-orange-50 text-orange-900 border-orange-300";
    case "very poor":
      return "bg-rose-50 text-rose-900 border-rose-200";
    case "severe":
      return "bg-red-100 text-red-950 border-red-300";
    default:
      return "bg-surface-muted text-ink-600 border-stone-border";
  }
}

export function CpcbBandBadge({
  cpcb,
  showRange = false,
}: CpcbBandBadgeProps) {
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1 text-xs font-medium whitespace-nowrap ${getCpcbStyle(cpcb.band)}`}
      title={cpcb.disclaimer}
    >
      <span className="text-[10px] font-semibold uppercase tracking-wide opacity-75">
        Indicative CPCB:
      </span>
      <span className="font-semibold">{cpcb.band}</span>
      {showRange && cpcb.aqiRange !== "N/A" && (
        <span className="font-mono tabular-nums opacity-80">
          ({cpcb.aqiRange})
        </span>
      )}
    </span>
  );
}
