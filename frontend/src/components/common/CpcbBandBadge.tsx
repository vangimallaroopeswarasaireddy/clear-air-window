import type { IndicativeCpcbBand } from "../../types/api";

interface CpcbBandBadgeProps {
  cpcb: IndicativeCpcbBand;
  showRange?: boolean;
}

function getCpcbStyle(band: string): string {
  switch (band.toLowerCase()) {
    case "good":
      return "bg-teal-50 text-teal-800 border-teal-200";
    case "satisfactory":
      return "bg-lime-50 text-lime-800 border-lime-200";
    case "moderate":
    case "moderately polluted":
      return "bg-yellow-50 text-yellow-900 border-yellow-200";
    case "poor":
      return "bg-orange-50 text-orange-900 border-orange-200";
    case "very poor":
      return "bg-rose-50 text-rose-800 border-rose-200";
    case "severe":
      return "bg-red-100 text-red-900 border-red-300";
    default:
      return "bg-slate-100 text-slate-700 border-slate-200";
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
        <span className="tabular-nums opacity-80">({cpcb.aqiRange})</span>
      )}
    </span>
  );
}
