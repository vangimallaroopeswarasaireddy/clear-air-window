import { useState } from "react";
import { RefreshCw } from "lucide-react";
import { getAdminIngestionStatus, getHealth } from "../lib/api";
import { useAdminSession } from "../hooks/useAdminSession";
import { useApiResource } from "../hooks/useApiResource";
import { useGrounds } from "../hooks/useGrounds";
import { PageHeader } from "../components/common/PageHeader";
import {
  EmptyStateCard,
  ErrorStateCard,
  LoadingCard,
} from "../components/common/StateCard";
import { AdminAuthBar } from "../components/admin/AdminAuthBar";
import { SystemHealthPanel } from "../components/admin/SystemHealthPanel";
import { IngestionRunsTable } from "../components/admin/IngestionRunsTable";
import { GroundCrudPanel } from "../components/admin/GroundCrudPanel";

export function AdminPage() {
  const session = useAdminSession();
  const [includeInactive, setIncludeInactive] = useState(false);

  const healthQuery = useApiResource((signal) => getHealth(signal), [], true);

  const ingestionQuery = useApiResource(
    (signal) => getAdminIngestionStatus(session.adminKey, 20, signal),
    [session.adminKey],
    session.isSignedIn,
  );

  const groundsQuery = useGrounds({ includeInactive });

  const handleRefreshAll = () => {
    healthQuery.refetch();
    groundsQuery.refetch();
    if (session.isSignedIn) {
      ingestionQuery.refetch();
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Operations, Health & Ground Registry"
        title="Admin & Operations"
        description="Inspect API health, upstream provider status, recent scheduled ingestion runs, and manage campus grounds using an X-Admin-Key stored solely in React state or tab sessionStorage."
        actions={
          <button
            type="button"
            onClick={handleRefreshAll}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-50"
          >
            <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
            Refresh Status
          </button>
        }
      />

      {/* Public API Health */}
      {healthQuery.loading && !healthQuery.data && (
        <LoadingCard message="Checking API health (/v1/health)..." />
      )}
      {healthQuery.error && (
        <ErrorStateCard
          title="Unable to reach /v1/health"
          error={healthQuery.error}
          onRetry={healthQuery.refetch}
        />
      )}
      {healthQuery.data && (
        <SystemHealthPanel
          health={healthQuery.data}
          providers={ingestionQuery.data?.providers}
        />
      )}

      {/* X-Admin-Key Session Bar */}
      <AdminAuthBar
        isSignedIn={session.isSignedIn}
        rememberInTab={session.rememberInTab}
        onUnlock={session.setSessionKey}
        onClear={session.clearSessionKey}
      />

      {/* Protected Operations Sections */}
      {!session.isSignedIn ? (
        <EmptyStateCard
          title="Protected operations locked"
          description="Enter your X-Admin-Key above to view ingestion run logs (/v1/admin/ingestion-status) and create, edit, or deactivate campus grounds (/v1/grounds). No credentials are stored in this repository."
        />
      ) : (
        <div className="space-y-6">
          {ingestionQuery.loading && !ingestionQuery.data && (
            <LoadingCard message="Loading ingestion status logs..." />
          )}
          {ingestionQuery.error && (
            <ErrorStateCard
              title="Admin ingestion status request failed"
              error={ingestionQuery.error}
              onRetry={ingestionQuery.refetch}
            />
          )}
          {ingestionQuery.data && (
            <IngestionRunsTable
              runs={ingestionQuery.data.runs}
              checkedAtUtc={ingestionQuery.data.checkedAtUtc}
            />
          )}

          {groundsQuery.error ? (
            <ErrorStateCard
              title="Unable to load registered grounds"
              error={groundsQuery.error}
              onRetry={groundsQuery.refetch}
            />
          ) : (
            <GroundCrudPanel
              grounds={groundsQuery.data?.grounds ?? []}
              adminKey={session.adminKey}
              includeInactive={includeInactive}
              onToggleIncludeInactive={setIncludeInactive}
              onMutated={groundsQuery.refetch}
            />
          )}
        </div>
      )}
    </div>
  );
}
