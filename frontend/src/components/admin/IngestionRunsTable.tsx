import type { IngestionRunRecord, IngestionStatus } from "../../types/api";
import { formatDurationMs, formatIstDateTime } from "../../lib/format";
import { EmptyStateCard } from "../common/StateCard";

interface IngestionRunsTableProps {
  runs: IngestionRunRecord[];
  checkedAtUtc: string;
}

const STATUS_STYLES: Record<IngestionStatus, string> = {
  ok: "border-sage-200 bg-sage-50 text-forest-900",
  partial: "border-amber-300 bg-amber-50 text-amber-900",
  failed: "border-rose-300 bg-rose-50 text-rose-800",
};

export function IngestionRunsTable({
  runs,
  checkedAtUtc,
}: IngestionRunsTableProps) {
  return (
    <section className="space-y-3 rounded-xl border border-stone-border bg-surface p-5 shadow-[0_1px_2px_rgba(20,58,47,0.04)]">
      <div className="flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="font-display text-sm font-bold text-ink-900">
            Recent Ingestion Runs ({runs.length})
          </h2>
          <p className="text-xs text-ink-600">
            Central scheduled Lambda ingestion logs from OpenAQ v3 and
            Open-Meteo CAMS.
          </p>
        </div>
        <span className="font-mono text-xs text-ink-500 tabular-nums">
          Checked: {formatIstDateTime(checkedAtUtc)}
        </span>
      </div>

      {runs.length === 0 ? (
        <EmptyStateCard
          title="No ingestion runs logged yet"
          description="The backend responded cleanly, and zero ingestion run records are stored in the active repository."
        />
      ) : (
        <div className="overflow-x-auto rounded-lg border border-stone-border">
          <table className="min-w-full divide-y divide-stone-border text-left text-xs">
            <thead className="bg-canvas font-semibold uppercase tracking-wide text-ink-500">
              <tr>
                <th scope="col" className="px-3.5 py-2.5">Provider / Run</th>
                <th scope="col" className="px-3.5 py-2.5">Status</th>
                <th scope="col" className="px-3.5 py-2.5">Started (IST)</th>
                <th scope="col" className="px-3.5 py-2.5">Polled</th>
                <th scope="col" className="px-3.5 py-2.5">Written</th>
                <th scope="col" className="px-3.5 py-2.5">Dupes</th>
                <th scope="col" className="px-3.5 py-2.5">HTTP Errs</th>
                <th scope="col" className="px-3.5 py-2.5">Duration</th>
                <th scope="col" className="px-3.5 py-2.5">Error Summary</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-stone-border/70 bg-surface font-mono text-ink-700 tabular-nums">
              {runs.map((run) => (
                <tr key={run.runId} className="transition-colors hover:bg-canvas/60">
                  <td className="px-3.5 py-2.5 font-sans whitespace-nowrap">
                    <p className="font-semibold text-ink-900">
                      {run.provider}
                    </p>
                    <p className="font-mono text-[10px] text-ink-500">
                      {run.runId}
                    </p>
                  </td>
                  <td className="px-3.5 py-2.5 font-sans whitespace-nowrap">
                    <span
                      className={`inline-flex rounded-full border px-2 py-0.5 text-[11px] font-semibold uppercase ${STATUS_STYLES[run.status]}`}
                    >
                      {run.status}
                    </span>
                  </td>
                  <td className="px-3.5 py-2.5 whitespace-nowrap">
                    {formatIstDateTime(run.startedAtUtc)}
                  </td>
                  <td className="px-3.5 py-2.5">{run.stationsPolled}</td>
                  <td className="px-3.5 py-2.5 font-semibold text-ink-900">
                    {run.recordsWritten}
                  </td>
                  <td className="px-3.5 py-2.5">{run.duplicatesSkipped}</td>
                  <td
                    className={`px-3.5 py-2.5 ${run.httpErrors > 0 ? "font-semibold text-rose-700" : ""}`}
                  >
                    {run.httpErrors}
                  </td>
                  <td className="px-3.5 py-2.5 whitespace-nowrap">
                    {formatDurationMs(run.durationMs)}
                  </td>
                  <td className="max-w-xs px-3.5 py-2.5 font-sans text-[11px] text-rose-700">
                    {run.errorSummary || (
                      <span className="text-ink-500">None</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
