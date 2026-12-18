import { ClipboardList, FileWarning, Scale } from "lucide-react";
import type { RecommendationResponse } from "../../types/api";
import { formatIstDateTime, formatUtcDateTime } from "../../lib/format";

interface AuditTrailPanelProps {
  recommendation: RecommendationResponse;
  modelNotice?: string;
}

export function AuditTrailPanel({
  recommendation,
  modelNotice,
}: AuditTrailPanelProps) {
  const allActiveCaps = recommendation.groundsEvaluated.flatMap((g) =>
    g.breakdown.activeCaps.map((cap) => `${g.groundName}: ${cap}`),
  );

  const perGroundDisclosures = recommendation.groundsEvaluated.flatMap((g) =>
    g.disclosures.map((d) => `${g.groundName}: ${d}`),
  );

  return (
    <section className="space-y-4 rounded-xl border border-stone-border bg-surface p-5 shadow-[0_1px_2px_rgba(20,58,47,0.04)] sm:p-6">
      <div className="flex items-center gap-2 border-b border-stone-border pb-3">
        <ClipboardList className="h-4 w-4 text-forest-800" aria-hidden="true" />
        <h2 className="font-display text-base font-bold text-ink-900">
          Recommendation Audit Trail
        </h2>
      </div>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        {/* Decision Metadata */}
        <div className="space-y-2.5 rounded-lg border border-stone-border bg-canvas/75 p-4 text-xs">
          <h3 className="text-[11px] font-bold uppercase tracking-wider text-ink-600">
            Evaluation Metadata
          </h3>
          <dl className="space-y-1.5 text-ink-700">
            <div className="flex justify-between gap-2">
              <dt className="text-ink-500">Verdict Code:</dt>
              <dd className="font-mono font-semibold text-ink-900">
                {recommendation.verdict}
              </dd>
            </div>
            <div className="flex justify-between gap-2">
              <dt className="text-ink-500">Winner Ground ID:</dt>
              <dd className="font-mono font-semibold text-ink-900">
                {recommendation.winnerGroundId ?? "null (no clear winner)"}
              </dd>
            </div>
            <div className="flex justify-between gap-2">
              <dt className="text-ink-500">Grounds Evaluated:</dt>
              <dd className="text-right font-mono text-ink-700">
                {recommendation.groundIds.join(", ")}
              </dd>
            </div>
            <div className="flex justify-between gap-2">
              <dt className="text-ink-500">Simulation Active:</dt>
              <dd className="font-mono text-ink-700">
                {String(recommendation.simulation.simulationActive)}
              </dd>
            </div>
            <div className="flex justify-between gap-2">
              <dt className="text-ink-500">Generated (IST):</dt>
              <dd className="font-mono tabular-nums">
                {formatIstDateTime(recommendation.generatedAtUtc)}
              </dd>
            </div>
            <div className="flex justify-between gap-2">
              <dt className="text-ink-500">Generated (UTC):</dt>
              <dd className="font-mono tabular-nums">
                {formatUtcDateTime(recommendation.generatedAtUtc)}
              </dd>
            </div>
          </dl>
        </div>

        {/* Disclosures & Hard Caps */}
        <div className="space-y-2.5 rounded-lg border border-stone-border bg-canvas/75 p-4 text-xs">
          <h3 className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-ink-600">
            <FileWarning className="h-3.5 w-3.5 text-amber-700" aria-hidden="true" />
            <span>Disclosures &amp; Active Guardrails</span>
          </h3>

          {allActiveCaps.length > 0 ? (
            <div className="space-y-1">
              <p className="font-semibold text-amber-900">Active Hard Caps:</p>
              <ul className="space-y-0.5 text-amber-950">
                {allActiveCaps.map((item, idx) => (
                  <li key={`audit-cap-${idx}`} className="font-mono text-[11px]">
                    • {item}
                  </li>
                ))}
              </ul>
            </div>
          ) : (
            <p className="text-ink-600">
              No hard-cap guardrails triggered on evaluated grounds.
            </p>
          )}

          {(recommendation.missingDataDisclosures.length > 0 ||
            perGroundDisclosures.length > 0) && (
            <div className="space-y-1 pt-1">
              <p className="font-semibold text-ink-900">
                Data Completeness Disclosures:
              </p>
              <ul className="space-y-0.5 text-ink-600">
                {recommendation.missingDataDisclosures.map((d, idx) => (
                  <li key={`miss-${idx}`}>• {d}</li>
                ))}
                {perGroundDisclosures.map((d, idx) => (
                  <li key={`gdisc-${idx}`}>• {d}</li>
                ))}
              </ul>
            </div>
          )}
        </div>
      </div>

      {/* Methodology & Model Grid Notes */}
      <div className="space-y-1.5 rounded-lg border border-sky-border bg-sky-tint/55 p-4 text-xs text-ink-700">
        <div className="flex items-center gap-1.5 font-semibold text-ink-900">
          <Scale className="h-3.5 w-3.5 text-sky-accent" aria-hidden="true" />
          <span>Regulatory Scale &amp; Model Provenance Notes</span>
        </div>
        <p className="leading-relaxed">{recommendation.cpcbMethodologyNote}</p>
        {modelNotice && <p className="leading-relaxed text-ink-600">{modelNotice}</p>}
      </div>
    </section>
  );
}
