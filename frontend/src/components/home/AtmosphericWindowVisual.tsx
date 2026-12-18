import { Clock, MapPin, ShieldCheck, Wind } from "lucide-react";

/**
 * Original architectural visual for the Hero illustrating Clear Air Window's
 * core concept: separating particulate concentration (µg/m³) from monitoring
 * evidence confidence (0–100). Conceptual diagram only — zero fabricated readings.
 */
export function AtmosphericWindowVisual() {
  return (
    <div className="rounded-xl border border-stone-border bg-surface p-5 shadow-[0_2px_10px_rgba(20,58,47,0.05)] sm:p-6">
      <div className="flex items-center justify-between gap-2 border-b border-stone-border pb-3.5">
        <div>
          <p className="font-mono text-[11px] font-medium uppercase tracking-wider text-forest-700">
            Decision Framework
          </p>
          <h2 className="font-display text-sm font-bold text-ink-900">
            Two Independent Evaluation Axes
          </h2>
        </div>
        <span className="rounded-md border border-stone-border bg-surface-muted px-2 py-0.5 font-mono text-[10px] font-medium text-ink-600">
          Conceptual Model
        </span>
      </div>

      {/* Original Atmospheric Aperture Illustration (SVG) */}
      <div className="mt-4 overflow-hidden rounded-lg border border-stone-border bg-forest-950 p-4 text-white">
        <svg
          xmlns="http://www.w3.org/2000/svg"
          viewBox="0 0 420 148"
          fill="none"
          role="img"
          aria-label="Illustration of an atmospheric window evaluating ground proximity, observation freshness, and particulate concentration separately"
          className="h-auto w-full"
        >
          {/* Architectural grid lines */}
          <rect
            x="10"
            y="10"
            width="400"
            height="128"
            rx="8"
            stroke="#2B6A58"
            strokeWidth="1.2"
          />
          <line x1="210" y1="10" x2="210" y2="138" stroke="#1F5445" strokeWidth="1" strokeDasharray="4 4" />
          <line x1="10" y1="74" x2="410" y2="74" stroke="#1F5445" strokeWidth="1" strokeDasharray="4 4" />

          {/* Atmospheric horizon bands */}
          <path
            d="M24 96C82 78 142 74 210 86C276 98 338 92 396 68"
            stroke="#8FB8A6"
            strokeWidth="2"
            strokeLinecap="round"
          />
          <path
            d="M24 114C90 100 156 96 226 106C288 115 344 110 396 92"
            stroke="#4A7566"
            strokeWidth="1.5"
            strokeLinecap="round"
          />

          {/* Ground proximity beacon (left pane) */}
          <circle cx="96" cy="54" r="24" stroke="#4A7566" strokeWidth="1" strokeDasharray="3 3" />
          <circle cx="96" cy="54" r="13" stroke="#8FB8A6" strokeWidth="1.2" />
          <circle cx="96" cy="54" r="4.5" fill="#E6EFEA" />

          {/* Clear sky window indicator (right pane) */}
          <rect
            x="278"
            y="26"
            width="98"
            height="34"
            rx="6"
            fill="#174035"
            stroke="#4A7566"
            strokeWidth="1"
          />
          <circle cx="294" cy="43" r="4" fill="#9BD0E6" />
          <line x1="306" y1="39" x2="362" y2="39" stroke="#E6EFEA" strokeWidth="2" strokeLinecap="round" />
          <line x1="306" y1="48" x2="346" y2="48" stroke="#8FB8A6" strokeWidth="1.6" strokeLinecap="round" />
        </svg>

        <div className="mt-3 grid grid-cols-2 gap-3 border-t border-forest-800 pt-3 text-[11px] text-sage-200">
          <div className="flex items-center gap-1.5">
            <Wind className="h-3.5 w-3.5 shrink-0 text-sage-200" aria-hidden="true" />
            <span>Axis 1: Raw PM2.5 (µg/m³)</span>
          </div>
          <div className="flex items-center gap-1.5">
            <ShieldCheck className="h-3.5 w-3.5 shrink-0 text-sky-border" aria-hidden="true" />
            <span>Axis 2: Evidence Confidence</span>
          </div>
        </div>
      </div>

      {/* Decoupled Comparison Principles */}
      <div className="mt-4 space-y-2.5 text-xs">
        <div className="flex items-start gap-2.5 rounded-lg border border-stone-border bg-canvas/80 p-3">
          <MapPin
            className="mt-0.5 h-4 w-4 shrink-0 text-forest-700"
            aria-hidden="true"
          />
          <div>
            <p className="font-semibold text-ink-900">
              Nearby, Fresh Station → High Confidence
            </p>
            <p className="mt-0.5 leading-relaxed text-ink-600">
              High monitoring confidence reflects strong evidence — even when
              particulate concentration is elevated.
            </p>
          </div>
        </div>

        <div className="flex items-start gap-2.5 rounded-lg border border-amber-200 bg-amber-50/55 p-3">
          <Clock
            className="mt-0.5 h-4 w-4 shrink-0 text-amber-800"
            aria-hidden="true"
          />
          <div>
            <p className="font-semibold text-ink-900">
              Distant, Hours-Old Reading → Capped Low Confidence
            </p>
            <p className="mt-0.5 leading-relaxed text-ink-600">
              Hard-cap guardrails stop stale or remote readings from silently
              beating fresher, nearby observations.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
