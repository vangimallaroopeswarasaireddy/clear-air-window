import { useEffect, useState, type FormEvent } from "react";
import {
  AlertTriangle,
  Eye,
  EyeOff,
  KeyRound,
  Loader2,
  Lock,
  LogOut,
} from "lucide-react";
import { Button } from "../common/Button";

export type AdminAuthStatus =
  | "locked"
  | "checking"
  | "verified"
  | "rejected"
  | "error";

interface AdminAuthBarProps {
  authStatus: AdminAuthStatus;
  rememberInTab: boolean;
  rejectionMessage?: string | null;
  onUnlock: (key: string, rememberInTab: boolean) => void;
  onClear: () => void;
}

export function AdminAuthBar({
  authStatus,
  rememberInTab,
  rejectionMessage,
  onUnlock,
  onClear,
}: AdminAuthBarProps) {
  const [draftKey, setDraftKey] = useState("");
  const [showKey, setShowKey] = useState(false);
  const [remember, setRemember] = useState(rememberInTab);

  useEffect(() => {
    setRemember(rememberInTab);
  }, [rememberInTab]);

  const showUnlockForm = authStatus === "locked" || authStatus === "rejected";

  const handleSubmit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!draftKey.trim()) {
      return;
    }
    onUnlock(draftKey.trim(), remember);
    setDraftKey("");
    setShowKey(false);
  };

  return (
    <section className="rounded-xl border border-stone-border bg-surface p-5 shadow-[0_1px_2px_rgba(20,58,47,0.04)]">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div className="space-y-1">
          <div className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-ink-900">
            <KeyRound className="h-4 w-4 text-forest-800" aria-hidden="true" />
            <span>Admin Session Access (X-Admin-Key)</span>
          </div>
          <p className="text-xs leading-relaxed text-ink-600">
            Required for{" "}
            <code className="font-mono text-[11px] text-ink-900">
              GET /v1/admin/ingestion-status
            </code>{" "}
            and{" "}
            <code className="font-mono text-[11px] text-ink-900">
              POST/PUT/DELETE /v1/grounds
            </code>
            . Verified server-side via constant-time{" "}
            <code className="font-mono text-[11px] text-ink-900">hmac.compare_digest</code>.
            Held only in React memory or optional tab{" "}
            <code className="font-mono text-[11px] text-ink-900">sessionStorage</code> —
            never hardcoded or written to{" "}
            <code className="font-mono text-[11px] text-ink-900">localStorage</code>.
          </p>
        </div>

        {authStatus === "verified" && (
          <div className="flex flex-wrap items-center gap-2 self-start">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-sage-200 bg-sage-50 px-2.5 py-1 text-xs font-semibold text-forest-900">
              <Lock className="h-3 w-3 text-forest-700" aria-hidden="true" />
              Key Verified ({rememberInTab ? "Tab Session" : "Memory Only"})
            </span>
            <Button variant="secondary" size="sm" onClick={onClear}>
              <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Lock &amp; Clear Key</span>
            </Button>
          </div>
        )}

        {authStatus === "checking" && (
          <div className="flex flex-wrap items-center gap-2 self-start">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-sky-border bg-sky-tint px-2.5 py-1 text-xs font-semibold text-sky-accent">
              <Loader2 className="h-3 w-3 animate-spin" aria-hidden="true" />
              Verifying Key...
            </span>
            <Button variant="secondary" size="sm" onClick={onClear}>
              <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Cancel</span>
            </Button>
          </div>
        )}

        {authStatus === "error" && (
          <div className="flex flex-wrap items-center gap-2 self-start">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-300 bg-amber-50 px-2.5 py-1 text-xs font-semibold text-amber-900">
              <AlertTriangle className="h-3 w-3" aria-hidden="true" />
              Verification Failed
            </span>
            <Button variant="secondary" size="sm" onClick={onClear}>
              <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Clear Key</span>
            </Button>
          </div>
        )}

        {authStatus === "rejected" && (
          <div className="flex flex-wrap items-center gap-2 self-start">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-rose-300 bg-rose-50 px-2.5 py-1 text-xs font-semibold text-rose-800">
              <AlertTriangle className="h-3 w-3" aria-hidden="true" />
              Key Rejected (Invalid Key)
            </span>
            <Button variant="secondary" size="sm" onClick={onClear}>
              <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Clear Key</span>
            </Button>
          </div>
        )}
      </div>

      {authStatus === "rejected" && (
        <div
          role="alert"
          className="mt-4 rounded-lg border border-rose-200 bg-rose-50/80 px-3.5 py-2.5 text-xs font-medium text-rose-900"
        >
          {rejectionMessage ||
            "The submitted X-Admin-Key was rejected by the backend. Protected operations remain locked."}
        </div>
      )}

      {showUnlockForm && (
        <form
          onSubmit={handleSubmit}
          className="mt-4 flex flex-col gap-3 border-t border-stone-border pt-4 sm:flex-row sm:items-end"
        >
          <div className="min-w-0 flex-1 space-y-1">
            <label
              htmlFor="admin-api-key-input"
              className="block text-xs font-semibold text-ink-700"
            >
              Enter X-Admin-Key
            </label>
            <div className="relative">
              <input
                id="admin-api-key-input"
                type={showKey ? "text" : "password"}
                value={draftKey}
                onChange={(e) => setDraftKey(e.target.value)}
                placeholder="Paste admin API key..."
                autoComplete="off"
                className="w-full rounded-lg border border-stone-strong bg-surface py-2 pr-10 pl-3 text-xs text-ink-900 placeholder:text-ink-500 focus:border-forest-700 focus:outline-none"
              />
              <button
                type="button"
                onClick={() => setShowKey((prev) => !prev)}
                aria-label={showKey ? "Hide admin key" : "Show admin key"}
                aria-pressed={showKey}
                className="absolute inset-y-0 right-0 flex items-center px-2.5 text-ink-500 hover:text-ink-900"
              >
                {showKey ? (
                  <EyeOff className="h-4 w-4" aria-hidden="true" />
                ) : (
                  <Eye className="h-4 w-4" aria-hidden="true" />
                )}
              </button>
            </div>
          </div>

          <label className="inline-flex items-center gap-2 pb-2 text-xs text-ink-700">
            <input
              type="checkbox"
              checked={remember}
              onChange={(e) => setRemember(e.target.checked)}
              className="h-4 w-4 rounded border-stone-strong accent-forest-900"
            />
            Keep in this tab only (sessionStorage)
          </label>

          <Button type="submit" variant="primary" size="sm" disabled={!draftKey.trim()}>
            <KeyRound className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Unlock Admin Tools</span>
          </Button>
        </form>
      )}
    </section>
  );
}
