import {
  AlertTriangle,
  CheckCircle2,
  Database,
  Globe,
  Server,
} from "lucide-react";
import type { HealthResponse, ProviderHealthSummary } from "../../types/api";
import { getApiBaseUrl } from "../../lib/api";
import { formatIstDateTime } from "../../lib/format";

interface SystemHealthPanelProps {
  health: HealthResponse;
  providers?: ProviderHealthSummary[];
}

function formatStorageBackend(backend: HealthResponse["storageBackend"]): string {
  if (backend === "dynamodb") {
    return "DynamoDB";
  }
  if (backend === "inmemory") {
    return "In-Memory";
  }
  return backend;
}

export function SystemHealthPanel({
  health,
  providers,
}: SystemHealthPanelProps) {
  const isOk = health.status === "ok";
  const apiBaseUrl = getApiBaseUrl();

  return (
    <section className="space-y-4 rounded-xl border border-stone-border bg-surface p-5 shadow-[0_1px_2px_rgba(20,58,47,0.04)]">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-stone-border pb-3">
        <div className="flex items-center gap-2">
          <Server className="h-4 w-4 text-forest-800" aria-hidden="true" />
          <h2 className="font-display text-sm font-bold text-ink-900">
            API &amp; Infrastructure Health (Public <span className="font-mono text-xs">/v1/health</span>)
          </h2>
        </div>
        <span
          className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-semibold ${
            isOk
              ? "border-sage-200 bg-sage-50 text-forest-900"
              : "border-amber-300 bg-amber-50 text-amber-900"
          }`}
        >
          {isOk ? (
            <CheckCircle2 className="h-3.5 w-3.5 text-forest-700" aria-hidden="true" />
          ) : (
            <AlertTriangle className="h-3.5 w-3.5" aria-hidden="true" />
          )}
          {health.status.toUpperCase()}
        </span>
      </div>

      <div className="grid grid-cols-1 gap-3 text-xs sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-lg border border-stone-border bg-canvas/75 p-3">
          <p className="text-[11px] font-semibold uppercase tracking-wide text-ink-500">
            API Version &amp; Base
          </p>
          <p className="mt-1 font-display font-bold text-ink-900">v{health.version}</p>
          <p
            title={apiBaseUrl}
            className="mt-0.5 break-all font-mono text-[11px] leading-snug text-ink-600"
          >
            {apiBaseUrl}
          </p>
        </div>

        <div className="rounded-lg border border-stone-border bg-canvas/75 p-3">
          <p className="inline-flex items-center gap-1 text-[11px] font-semibold uppercase tracking-wide text-ink-500">
            <Globe className="h-3 w-3" aria-hidden="true" />
            AWS Region
          </p>
          <p className="mt-1 font-mono font-bold text-ink-900">
            {health.region}
          </p>
          <p className="mt-0.5 font-mono text-[11px] text-ink-600 tabular-nums">
            Checked: {formatIstDateTime(health.checkedAtUtc)}
          </p>
        </div>

        <div className="rounded-lg border border-stone-border bg-canvas/75 p-3">
          <p className="inline-flex items-center gap-1 text-[11px] font-semibold uppercase tracking-wide text-ink-500">
            <Database className="h-3 w-3" aria-hidden="true" />
            Storage Backend
          </p>
          <p className="mt-1 font-display font-bold text-ink-900">
            {formatStorageBackend(health.storageBackend)}
          </p>
          <p className="mt-0.5 text-[11px] text-ink-600">
            DynamoDB reachable:{" "}
            {health.storageBackend === "inmemory"
              ? "N/A (in-memory)"
              : health.dynamodbReachable
                ? "Yes"
                : "No"}
          </p>
        </div>

        <div className="rounded-lg border border-stone-border bg-canvas/75 p-3">
          <p className="text-[11px] font-semibold uppercase tracking-wide text-ink-500">
            Last Successful Ingest
          </p>
          <p className="mt-1 font-mono font-bold text-ink-900 tabular-nums">
            {health.lastIngestUtc
              ? formatIstDateTime(health.lastIngestUtc)
              : "No runs recorded"}
          </p>
          <p className="mt-0.5 text-[11px] text-ink-600">
            Reported by backend store
          </p>
        </div>
      </div>

      {providers && providers.length > 0 && (
        <div className="space-y-2 border-t border-stone-border pt-3">
          <h3 className="text-[11px] font-bold uppercase tracking-wider text-ink-600">
            Upstream Data Source Status
          </h3>
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
            {providers.map((prov) => (
              <div
                key={prov.providerId}
                className="space-y-1 rounded-lg border border-stone-border bg-canvas/75 p-3 text-xs"
              >
                <p className="font-display font-bold text-ink-900">{prov.displayName}</p>
                <p className="text-[11px] text-ink-600">
                  {prov.attributionText}
                </p>
                <div className="flex flex-wrap gap-x-4 gap-y-1 pt-1 font-mono text-[11px] tabular-nums">
                  <span className="text-forest-800">
                    Last OK: {formatIstDateTime(prov.lastOkUtc)}
                  </span>
                  <span className="text-rose-700">
                    Last Error:{" "}
                    {prov.lastErrorUtc
                      ? formatIstDateTime(prov.lastErrorUtc)
                      : "None"}
                  </span>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </section>
  );
}
