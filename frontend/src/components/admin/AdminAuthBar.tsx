import { useState, type FormEvent } from "react";
import { Eye, EyeOff, KeyRound, Lock, LogOut } from "lucide-react";

interface AdminAuthBarProps {
  isSignedIn: boolean;
  rememberInTab: boolean;
  onUnlock: (key: string, rememberInTab: boolean) => void;
  onClear: () => void;
}

export function AdminAuthBar({
  isSignedIn,
  rememberInTab,
  onUnlock,
  onClear,
}: AdminAuthBarProps) {
  const [draftKey, setDraftKey] = useState("");
  const [showKey, setShowKey] = useState(false);
  const [remember, setRemember] = useState(rememberInTab);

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
    <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div className="space-y-1">
          <div className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-slate-800">
            <KeyRound className="h-4 w-4 text-teal-700" aria-hidden="true" />
            <span>Admin Session Access (X-Admin-Key)</span>
          </div>
          <p className="text-xs text-slate-600">
            Required for{" "}
            <code className="font-mono text-[11px]">
              GET /v1/admin/ingestion-status
            </code>{" "}
            and{" "}
            <code className="font-mono text-[11px]">
              POST/PUT/DELETE /v1/grounds
            </code>
            . Verified server-side via constant-time{" "}
            <code className="font-mono text-[11px]">hmac.compare_digest</code>.
            Held only in React memory or optional tab{" "}
            <code className="font-mono text-[11px]">sessionStorage</code> —
            never hardcoded or written to{" "}
            <code className="font-mono text-[11px]">localStorage</code>.
          </p>
        </div>

        {isSignedIn && (
          <div className="flex items-center gap-2 self-start">
            <span className="inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-xs font-semibold text-emerald-800">
              <Lock className="h-3 w-3" aria-hidden="true" />
              Key Loaded ({rememberInTab ? "Tab Session" : "Memory Only"})
            </span>
            <button
              type="button"
              onClick={onClear}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-50"
            >
              <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
              Lock &amp; Clear Key
            </button>
          </div>
        )}
      </div>

      {!isSignedIn && (
        <form
          onSubmit={handleSubmit}
          className="mt-4 flex flex-col gap-3 border-t border-slate-100 pt-4 sm:flex-row sm:items-end"
        >
          <div className="min-w-0 flex-1 space-y-1">
            <label
              htmlFor="admin-api-key-input"
              className="block text-xs font-semibold text-slate-700"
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
                className="w-full rounded-lg border border-slate-300 bg-white py-2 pr-10 pl-3 text-xs text-slate-900 focus:border-teal-600 focus:outline-none"
              />
              <button
                type="button"
                onClick={() => setShowKey((prev) => !prev)}
                aria-label={showKey ? "Hide admin key" : "Show admin key"}
                className="absolute inset-y-0 right-0 flex items-center px-2.5 text-slate-500 hover:text-slate-700"
              >
                {showKey ? (
                  <EyeOff className="h-4 w-4" aria-hidden="true" />
                ) : (
                  <Eye className="h-4 w-4" aria-hidden="true" />
                )}
              </button>
            </div>
          </div>

          <label className="inline-flex items-center gap-2 pb-2 text-xs text-slate-700">
            <input
              type="checkbox"
              checked={remember}
              onChange={(e) => setRemember(e.target.checked)}
              className="h-4 w-4 rounded border-slate-300 text-teal-700 focus:ring-teal-600"
            />
            Keep in this tab only (sessionStorage)
          </label>

          <button
            type="submit"
            disabled={!draftKey.trim()}
            className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-teal-700 px-4 py-2 text-xs font-semibold text-white transition hover:bg-teal-800 disabled:cursor-not-allowed disabled:opacity-50"
          >
            <KeyRound className="h-3.5 w-3.5" aria-hidden="true" />
            Unlock Admin Tools
          </button>
        </form>
      )}
    </section>
  );
}
