import { CalendarClock, CheckCircle2, Clock } from "lucide-react";
import type { PracticeSlot, RecommendationResponse } from "../../types/api";
import {
  formatIstDateTime,
  formatIstTimeRange,
  formatPm25,
} from "../../lib/format";
import { CpcbBandBadge } from "../common/CpcbBandBadge";
import { SourceTypeBadge } from "../common/SourceTypeBadge";
import { VerdictBadge } from "../common/VerdictBadge";

interface VerdictSummaryCardProps {
  recommendation: RecommendationResponse;
  recommendedSlot: PracticeSlot | null;
}

export function VerdictSummaryCard({
  recommendation,
  recommendedSlot,
}: VerdictSummaryCardProps) {
  const winnerEntry = recommendation.winnerGroundId
    ? recommendation.groundsEvaluated.find(
        (g) => g.groundId === recommendation.winnerGroundId,
      )
    : null;

  return (
    <section className="rounded-xl border border-stone-border bg-surface p-5 shadow-[0_1px_2px_rgba(20,58,47,0.04)] sm:p-6">
      <div className="flex flex-col gap-3 border-b border-stone-border pb-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap items-center gap-2.5">
          <VerdictBadge
            verdict={recommendation.verdict}
            label={recommendation.verdictLabel}
          />
          {winnerEntry && (
            <span className="inline-flex items-center gap-1.5 rounded-full border border-sage-200 bg-sage-50 px-3 py-1 text-xs font-semibold text-forest-900">
              <CheckCircle2 className="h-3.5 w-3.5 text-forest-700" aria-hidden="true" />
              Selected Ground: {winnerEntry.groundName} ({winnerEntry.city})
            </span>
          )}
        </div>
        <span className="inline-flex items-center gap-1.5 font-mono text-xs text-ink-500 tabular-nums">
          <Clock className="h-3.5 w-3.5" aria-hidden="true" />
          Generated: {formatIstDateTime(recommendation.generatedAtUtc)}
        </span>
      </div>

      <div className="mt-4 grid grid-cols-1 gap-5 lg:grid-cols-12">
        <div className="space-y-2 lg:col-span-7">
          <h2 className="text-[11px] font-bold uppercase tracking-wider text-ink-500">
            Why This Recommendation Was Generated
          </h2>
          <p className="text-sm leading-relaxed text-ink-900">
            {recommendation.summaryReason}
          </p>
          <p className="text-xs leading-relaxed text-ink-600">
            Evaluated {recommendation.groundsEvaluated.length} ground(s) for a{" "}
            <strong className="font-semibold text-ink-900">
              {recommendation.durationHrs}-hour
            </strong>{" "}
            activity duration. Verdicts summarize relative monitoring evidence
            and concentration estimates — never a medical safety guarantee.
          </p>
        </div>

        <div className="rounded-xl border border-sky-border bg-sky-tint/55 p-4 lg:col-span-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 font-display text-xs font-bold text-ink-900">
              <CalendarClock
                className="h-4 w-4 text-sky-accent"
                aria-hidden="true"
              />
              Recommended Activity Window
            </span>
            <SourceTypeBadge
              sourceType={
                recommendedSlot || recommendation.windowStartUtc
                  ? "model_forecast"
                  : "unavailable"
              }
            />
          </div>

          {recommendedSlot ? (
            <div className="mt-2.5 space-y-2">
              <p className="font-display text-sm font-bold text-ink-900 tabular-nums">
                {formatIstTimeRange(
                  recommendedSlot.slotStartUtc,
                  recommendedSlot.slotEndUtc,
                )}
              </p>
              <div className="flex flex-wrap items-center gap-3 text-xs text-ink-700">
                <span className="tabular-nums">
                  Forecast Mean PM2.5:{" "}
                  <strong className="font-mono font-semibold text-ink-900">
                    {formatPm25(recommendedSlot.meanPm25)}
                  </strong>
                </span>
                <span className="font-mono text-ink-600 tabular-nums">
                  Peak: {formatPm25(recommendedSlot.maxPm25)}
                </span>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <CpcbBandBadge cpcb={recommendedSlot.indicativeCpcbBand} />
              </div>
              <p className="text-[11px] leading-relaxed text-ink-600">
                {recommendedSlot.note}
              </p>
            </div>
          ) : recommendation.windowStartUtc ? (
            <p className="mt-2 font-mono text-xs text-ink-700 tabular-nums">
              Requested window start:{" "}
              {formatIstDateTime(recommendation.windowStartUtc)} (
              {recommendation.durationHrs}h duration)
            </p>
          ) : (
            <p className="mt-2 text-xs text-ink-600">
              No CAMS hourly forecast slots are stored yet for the selected
              ground.
            </p>
          )}
        </div>
      </div>
    </section>
  );
}
