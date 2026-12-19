import { useCallback, useEffect, useState } from "react";
import { RefreshCw } from "lucide-react";
import { getAdminIngestionStatus, getHealth } from "../lib/api";
import { useAdminSession } from "../hooks/useAdminSession";
import { useApiResource } from "../hooks/useApiResource";
import { useGrounds } from "../hooks/useGrounds";
import { Button } from "../components/common/Button";
import { PageHeader } from "../components/common/PageHeader";
import {
  EmptyStateCard,
  ErrorStateCard,
  LoadingCard,
} from "../components/common/StateCard";
import {
  AdminAuthBar,
  type AdminAuthStatus,
} from "../components/admin/AdminAuthBar";
import { SystemHealthPanel } from "../components/admin/SystemHealthPanel";
import { IngestionRunsTable } from "../components/admin/IngestionRunsTable";
import { GroundCrudPanel } from "../components/admin/GroundCrudPanel";

export function AdminPage() {
  const session = useAdminSession();
  const [includeInactive, setIncludeInactive] = useState(false);
  const [rejectedMessage, setRejectedMessage] = useState<string | null>(null);

  const healthQuery = useApiResource(
    (signal) => getHealth(signal, { cacheTtlMs: 0, forceRefresh: true }),
    [],
    true,
  );

  const ingestionQuery = useApiResource(
    (signal) => getAdminIngestionStatus(session.adminKey, 20, signal),
    [session.adminKey],
    session.isSignedIn,
  );

  const groundsQuery = useGrounds({ includeInactive });

  const isAuthRejected = Boolean(
    session.isSignedIn &&
      ingestionQuery.error &&
      (ingestionQuery.error.status === 401 ||
        ingestionQuery.error.status === 403),
  );

  const handleUnlock = useCallback(
    (key: string, rememberInTab: boolean) => {
      setRejectedMessage(null);
      session.setSessionKey(key, rememberInTab);
    },
    [session],
  );

  const handleClear = useCallback(() => {
    setRejectedMessage(null);
    session.clearSessionKey();
  }, [session]);

  const handleMutationAuthRejected = useCallback(
    (message: string) => {
      setRejectedMessage(message);
      session.clearSessionKey();
    },
    [session],
  );

  // Never keep a rejected key persisted in React state or tab sessionStorage.
  useEffect(() => {
    if (isAuthRejected) {
      setRejectedMessage(
        `${ingestionQuery.error?.message ?? "Invalid X-Admin-Key."} [${ingestionQuery.error?.code ?? "UNAUTHORIZED"}]`,
      );
      session.clearSessionKey();
    }
  }, [isAuthRejected, ingestionQuery.error, session]);

  const isAuthVerified = Boolean(
    session.isSignedIn && ingestionQuery.data && !isAuthRejected,
  );
  const hasNonAuthError = Boolean(
    session.isSignedIn && ingestionQuery.error && !isAuthRejected,
  );
  const authStatus: AdminAuthStatus = rejectedMessage
    ? "rejected"
    : !session.isSignedIn
      ? "locked"
      : isAuthVerified
        ? "verified"
        : hasNonAuthError
          ? "error"
          : ingestionQuery.loading
            ? "checking"
            : "locked";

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
          <Button variant="secondary" size="sm" onClick={handleRefreshAll}>
            <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Refresh Status</span>
          </Button>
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
        authStatus={authStatus}
        rememberInTab={session.rememberInTab}
        rejectionMessage={rejectedMessage}
        onUnlock={handleUnlock}
        onClear={handleClear}
      />

      {/* Protected Operations Sections */}
      {rejectedMessage ? (
        <EmptyStateCard
          title="Protected operations remain locked"
          description="The provided X-Admin-Key was rejected by the backend API (HTTP 401/403). Enter a valid admin key above to unlock ingestion logs and campus ground management."
        />
      ) : !session.isSignedIn ? (
        <EmptyStateCard
          title="Protected operations locked"
          description="Enter your X-Admin-Key above to view ingestion run logs (/v1/admin/ingestion-status) and create, edit, or deactivate campus grounds (/v1/grounds). No credentials are stored in this repository."
        />
      ) : ingestionQuery.loading && !ingestionQuery.data ? (
        <LoadingCard message="Verifying X-Admin-Key and loading ingestion status logs..." />
      ) : ingestionQuery.error ? (
        <ErrorStateCard
          title="Admin ingestion status request failed"
          error={ingestionQuery.error}
          onRetry={ingestionQuery.refetch}
        />
      ) : (
        <div className="space-y-6">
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
              onAuthRejected={handleMutationAuthRejected}
            />
          )}
        </div>
      )}
    </div>
  );
}
