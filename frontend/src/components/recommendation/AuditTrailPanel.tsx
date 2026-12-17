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
    <section className="space-y-4 rounded-xl border border-slate-200 bg-white p-5 shadow-xs sm:p-6">
      <div className="flex items-center gap-2 border-b border-slate-100 pb-3">
        <ClipboardList className="h-4 w-4 text-teal-700" aria-hidden="true" />
        <h2 className="text-base font-bold text-slate-900">
          Recommendation Audit Trail
        </h2>
      </div>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        {/* Decision Metadata */}
        <div className="space-y-2 rounded-lg border border-slate-200 bg-slate-50/70 p-4 text-xs">
          <h3 className="font-bold uppercase tracking-wide text-slate-700">
            Evaluation Metadata
          </h3>
          <dl className="space-y-1.5 text-slate-700">
            <div className="flex justify-between gap-2">
              <dt className="text-slate-500">Verdict Code:</dt>
              <dd className="font-mono font-semibold text-slate-900">
                {recommendation.verdict}
              </dd>
            </div>
            <div className="flex justify-between gap-2">
              <dt className="text-slate-500">Winner Ground ID:</dt>
              <dd className="font-mono font-semibold text-slate-900">
                {recommendation.winnerGroundId ?? "null (no clear winner)"}
              </dd>
            </div>
            <div className="flex justify-between gap-2">
              <dt className="text-slate-500">Grounds Evaluated:</dt>
              <dd className="font-mono text-slate-800">
                {recommendation.groundIds.join(", ")}
              </dd>
            </div>
            <div className="flex justify-between gap-2">
              <dt className="text-slate-500">Simulation Active:</dt>
              <dd className="font-mono text-slate-800">
                {String(recommendation.simulation.simulationActive)}
              </dd>
            </div>
            <div className="flex justify-between gap-2">
              <dt className="text-slate-500">Generated (IST):</dt>
              <dd className="tabular-nums">
                {formatIstDateTime(recommendation.generatedAtUtc)}
              </dd>
            </div>
            <div className="flex justify-between gap-2">
              <dt className="text-slate-500">Generated (UTC):</dt>
              <dd className="tabular-nums">
                {formatUtcDateTime(recommendation.generatedAtUtc)}
              </dd>
            </div>
          </dl>
        </div>

        {/* Disclosures & Hard Caps */}
        <div className="space-y-2 rounded-lg border border-slate-200 bg-slate-50/70 p-4 text-xs">
          <h3 className="inline-flex items-center gap-1.5 font-bold uppercase tracking-wide text-slate-700">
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
            <p className="text-slate-600">
              No hard-cap guardrails triggered on evaluated grounds.
            </p>
          )}

          {(recommendation.missingDataDisclosures.length > 0 ||
            perGroundDisclosures.length > 0) && (
            <div className="space-y-1 pt-1">
              <p className="font-semibold text-slate-800">
                Data Completeness Disclosures:
              </p>
              <ul className="space-y-0.5 text-slate-600">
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
      <div className="space-y-1.5 rounded-lg border border-sky-200 bg-sky-50/60 p-3.5 text-xs text-sky-950">
        <div className="flex items-center gap-1.5 font-semibold">
          <Scale className="h-3.5 w-3.5 text-sky-700" aria-hidden="true" />
          <span>Regulatory Scale &amp; Model Provenance Notes</span>
        </div>
        <p>{recommendation.cpcbMethodologyNote}</p>
        {modelNotice && <p className="text-sky-900">{modelNotice}</p>}
      </div>
    </section>
  );
}
