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

export function SystemHealthPanel({
  health,
  providers,
}: SystemHealthPanelProps) {
  const isOk = health.status === "ok";

  return (
    <section className="space-y-4 rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
        <div className="flex items-center gap-2">
          <Server className="h-4 w-4 text-teal-700" aria-hidden="true" />
          <h2 className="text-sm font-bold text-slate-900">
            API &amp; Infrastructure Health (Public `/v1/health`)
          </h2>
        </div>
        <span
          className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-semibold ${
            isOk
              ? "border-emerald-200 bg-emerald-50 text-emerald-800"
              : "border-amber-300 bg-amber-50 text-amber-900"
          }`}
        >
          {isOk ? (
            <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
          ) : (
            <AlertTriangle className="h-3.5 w-3.5" aria-hidden="true" />
          )}
          {health.status.toUpperCase()}
        </span>
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4 text-xs">
        <div className="rounded-lg border border-slate-200 bg-slate-50/70 p-3">
          <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
            API Version &amp; Base
          </p>
          <p className="mt-1 font-bold text-slate-900">v{health.version}</p>
          <p className="mt-0.5 truncate font-mono text-[11px] text-slate-600">
            {getApiBaseUrl()}
          </p>
        </div>

        <div className="rounded-lg border border-slate-200 bg-slate-50/70 p-3">
          <p className="inline-flex items-center gap-1 text-[11px] font-semibold uppercase tracking-wide text-slate-500">
            <Globe className="h-3 w-3" aria-hidden="true" />
            AWS Region
          </p>
          <p className="mt-1 font-mono font-bold text-slate-900">
            {health.region}
          </p>
          <p className="mt-0.5 text-[11px] text-slate-600">
            Checked: {formatIstDateTime(health.checkedAtUtc)}
          </p>
        </div>

        <div className="rounded-lg border border-slate-200 bg-slate-50/70 p-3">
          <p className="inline-flex items-center gap-1 text-[11px] font-semibold uppercase tracking-wide text-slate-500">
            <Database className="h-3 w-3" aria-hidden="true" />
            Storage Backend
          </p>
          <p className="mt-1 font-bold capitalize text-slate-900">
            {health.storageBackend}
          </p>
          <p className="mt-0.5 text-[11px] text-slate-600">
            DynamoDB reachable: {health.dynamodbReachable ? "Yes" : "No"}
          </p>
        </div>

        <div className="rounded-lg border border-slate-200 bg-slate-50/70 p-3">
          <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
            Last Successful Ingest
          </p>
          <p className="mt-1 font-bold text-slate-900 tabular-nums">
            {health.lastIngestUtc
              ? formatIstDateTime(health.lastIngestUtc)
              : "No runs recorded"}
          </p>
          <p className="mt-0.5 text-[11px] text-slate-600">
            Reported by backend store
          </p>
        </div>
      </div>

      {providers && providers.length > 0 && (
        <div className="space-y-2 border-t border-slate-100 pt-3">
          <h3 className="text-xs font-bold uppercase tracking-wide text-slate-700">
            Upstream Data Source Status
          </h3>
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
            {providers.map((prov) => (
              <div
                key={prov.providerId}
                className="space-y-1 rounded-lg border border-slate-200 bg-slate-50/60 p-3 text-xs"
              >
                <p className="font-bold text-slate-900">{prov.displayName}</p>
                <p className="text-[11px] text-slate-600">
                  {prov.attributionText}
                </p>
                <div className="flex flex-wrap gap-x-4 gap-y-1 pt-1 text-[11px] tabular-nums">
                  <span className="text-emerald-800">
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
