import { Activity, Clock, MapPin, ShieldCheck } from "lucide-react";
import { formatIstDateTime } from "../../lib/format";
import { isFreshStationSnapshot } from "../../lib/freshness";
import type { GroundItem } from "../../types/api";

interface OverviewStatsProps {
  grounds: GroundItem[];
  totalRegisteredCount?: number;
  isFiltered?: boolean;
  generatedAtUtc: string | null;
}

export function OverviewStats({
  grounds,
  totalRegisteredCount,
  isFiltered = false,
  generatedAtUtc,
}: OverviewStatsProps) {
  const totalGrounds = grounds.length;
  const registeredTotal = totalRegisteredCount ?? totalGrounds;
  const highOrMediumCount = grounds.filter((g) => {
    const band = g.latestSnapshot?.confidenceBand;
    return band === "HIGH" || band === "MEDIUM";
  }).length;

  const freshCount = grounds.filter((g) =>
    isFreshStationSnapshot(g.latestSnapshot),
  ).length;

  const pm25Values = grounds
    .map((g) => g.latestSnapshot?.estimatedPm25)
    .filter((v): v is number => typeof v === "number" && Number.isFinite(v));

  const minPm25 = pm25Values.length > 0 ? Math.min(...pm25Values) : null;
  const maxPm25 = pm25Values.length > 0 ? Math.max(...pm25Values) : null;
  const pm25RangeLabel =
    minPm25 !== null && maxPm25 !== null
      ? minPm25 === maxPm25
        ? `${minPm25.toFixed(1)} µg/m³`
        : `${minPm25.toFixed(1)}–${maxPm25.toFixed(1)} µg/m³`
      : "No readings yet";

  const cards = [
    {
      label: isFiltered ? "Filtered Grounds" : "Active Grounds",
      value: isFiltered
        ? `${totalGrounds} / ${registeredTotal}`
        : String(totalGrounds),
      helper: isFiltered
        ? "Matching active city / confidence filters"
        : "Campus grounds loaded from API",
      icon: MapPin,
      accent: "border-sage-200 bg-sage-50 text-forest-800",
    },
    {
      label: "PM2.5 Range (Raw)",
      value: pm25RangeLabel,
      helper: "Across grounds with estimates",
      icon: Activity,
      accent: "border-sky-border bg-sky-tint text-sky-accent",
    },
    {
      label: "High / Medium Confidence",
      value: `${highOrMediumCount} / ${totalGrounds}`,
      helper: "Confidence score ≥ 50 (evidence axis)",
      icon: ShieldCheck,
      accent: "border-sage-200 bg-sage-100 text-forest-900",
    },
    {
      label: "Fresh Station Readings",
      unitSuffix: "(≤ 60m)",
      value: `${freshCount} / ${totalGrounds}`,
      helper: generatedAtUtc
        ? `Snapshot: ${formatIstDateTime(generatedAtUtc)}`
        : "Awaiting live snapshot",
      icon: Clock,
      accent: "border-stone-border bg-surface-muted text-ink-700",
    },
  ];

  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
      {cards.map((card) => {
        const Icon = card.icon;
        return (
          <div
            key={card.label}
            className="rounded-xl border border-stone-border bg-surface p-4 shadow-[0_1px_2px_rgba(20,58,47,0.04)]"
          >
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-ink-500">
                {card.label}
                {"unitSuffix" in card && card.unitSuffix ? (
                  <span className="normal-case"> {card.unitSuffix}</span>
                ) : null}
              </span>
              <span
                className={`flex h-8 w-8 items-center justify-center rounded-lg border ${card.accent}`}
              >
                <Icon className="h-4 w-4" aria-hidden="true" />
              </span>
            </div>
            <p className="font-mono mt-2.5 text-xl font-semibold tracking-tight text-ink-900 tabular-nums">
              {card.value}
            </p>
            <p className="mt-1 text-xs text-ink-500">{card.helper}</p>
          </div>
        );
      })}
    </div>
  );
}
