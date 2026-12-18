import type { ReactNode } from "react";
import { AlertTriangle, Inbox, Loader2, RefreshCw } from "lucide-react";
import type { ApiClientError } from "../../lib/api";
import { BrandLogo } from "./BrandLogo";

interface LoadingCardProps {
  message?: string;
}

export function LoadingCard({
  message = "Loading environmental data...",
}: LoadingCardProps) {
  return (
    <div
      role="status"
      aria-live="polite"
      className="flex flex-col items-center justify-center gap-3.5 rounded-xl border border-stone-border bg-surface px-6 py-12 text-center shadow-[0_1px_2px_rgba(20,58,47,0.04)]"
    >
      <div className="flex items-center gap-2.5">
        <BrandLogo size="sm" showWordmark={false} />
        <Loader2
          className="h-5 w-5 animate-spin text-forest-700"
          aria-hidden="true"
        />
      </div>
      <p className="text-sm font-medium text-ink-600">{message}</p>
    </div>
  );
}

interface EmptyStateCardProps {
  title: string;
  description: string;
  action?: ReactNode;
}

export function EmptyStateCard({
  title,
  description,
  action,
}: EmptyStateCardProps) {
  return (
    <div className="flex flex-col items-center justify-center gap-3 rounded-xl border border-dashed border-stone-strong bg-surface px-6 py-12 text-center">
      <div className="flex h-11 w-11 items-center justify-center rounded-lg bg-surface-muted text-ink-500">
        <Inbox className="h-5 w-5" aria-hidden="true" />
      </div>
      <div className="max-w-lg space-y-1">
        <h3 className="font-display text-base font-semibold text-ink-900">
          {title}
        </h3>
        <p className="text-sm leading-relaxed text-ink-600">{description}</p>
      </div>
      {action && <div className="pt-1">{action}</div>}
    </div>
  );
}

interface ErrorStateCardProps {
  title?: string;
  error: ApiClientError;
  onRetry?: () => void;
}

export function ErrorStateCard({
  title = "Unable to load live data",
  error,
  onRetry,
}: ErrorStateCardProps) {
  return (
    <div
      role="alert"
      className="rounded-xl border border-rose-200 bg-rose-50/75 p-5 text-ink-900"
    >
      <div className="flex items-start gap-3">
        <AlertTriangle
          className="mt-0.5 h-5 w-5 shrink-0 text-rose-700"
          aria-hidden="true"
        />
        <div className="min-w-0 flex-1 space-y-2">
          <h3 className="font-display text-sm font-semibold text-rose-950">
            {title}
          </h3>
          <p className="text-sm leading-relaxed text-rose-900">
            {error.message}
          </p>
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-rose-800">
            <span>
              Code: <code className="font-mono font-semibold">{error.code}</code>
            </span>
            {error.status > 0 && <span>HTTP {error.status}</span>}
            {error.requestId && (
              <span>
                Request ID:{" "}
                <code className="font-mono">{error.requestId}</code>
              </span>
            )}
          </div>
          {onRetry && (
            <div className="pt-1">
              <button
                type="button"
                onClick={onRetry}
                className="inline-flex items-center gap-1.5 rounded-lg border border-rose-300 bg-surface px-3 py-1.5 text-xs font-semibold text-rose-900 transition hover:bg-rose-100"
              >
                <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                Retry Request
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
