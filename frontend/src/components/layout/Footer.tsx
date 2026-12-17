import { Link } from "react-router-dom";

export function Footer() {
  return (
    <footer className="mt-auto border-t border-slate-200 bg-white">
      <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 gap-6 md:grid-cols-3">
          <div className="space-y-2">
            <h2 className="text-sm font-bold text-slate-900">
              Clear Air Window
            </h2>
            <p className="text-xs leading-relaxed text-slate-600">
              Confidence-aware environmental intelligence for campus outdoor
              activity planning. Evaluates raw PM2.5 (µg/m³) separately from
              monitoring evidence confidence (0–100).
            </p>
            <p className="text-[11px] text-slate-500">
              Evidence-framed guidance only — never a medical safety guarantee.
            </p>
          </div>

          <div className="space-y-2">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-700">
              Data Attribution
            </h3>
            <ul className="space-y-1.5 text-xs text-slate-600">
              <li>
                Ground observations:{" "}
                <a
                  href="https://docs.openaq.org/"
                  target="_blank"
                  rel="noreferrer"
                  className="font-medium text-teal-700 underline-offset-2 hover:underline"
                >
                  OpenAQ API v3
                </a>
              </li>
              <li>
                Forecast model (~45 km grid):{" "}
                <a
                  href="https://open-meteo.com/en/docs/air-quality-api"
                  target="_blank"
                  rel="noreferrer"
                  className="font-medium text-teal-700 underline-offset-2 hover:underline"
                >
                  Open-Meteo Air Quality (CAMS Global)
                </a>
              </li>
              <li>
                Map tiles:{" "}
                <a
                  href="https://www.openstreetmap.org/copyright"
                  target="_blank"
                  rel="noreferrer"
                  className="font-medium text-teal-700 underline-offset-2 hover:underline"
                >
                  OpenStreetMap contributors
                </a>
              </li>
              <li>Regulatory scale: India CPCB National AQI (indicative bands)</li>
            </ul>
          </div>

          <div className="space-y-2">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-700">
              Platform Links
            </h3>
            <div className="grid grid-cols-2 gap-1.5 text-xs">
              <Link
                to="/dashboard"
                className="text-slate-600 transition hover:text-teal-700"
              >
                Dashboard
              </Link>
              <Link
                to="/compare"
                className="text-slate-600 transition hover:text-teal-700"
              >
                Ground Comparison
              </Link>
              <Link
                to="/map"
                className="text-slate-600 transition hover:text-teal-700"
              >
                Interactive Map
              </Link>
              <Link
                to="/analytics"
                className="text-slate-600 transition hover:text-teal-700"
              >
                Analytics
              </Link>
              <Link
                to="/recommendations"
                className="text-slate-600 transition hover:text-teal-700"
              >
                Recommendations
              </Link>
              <Link
                to="/methodology"
                className="text-slate-600 transition hover:text-teal-700"
              >
                Methodology
              </Link>
              <Link
                to="/admin"
                className="text-slate-600 transition hover:text-teal-700"
              >
                Admin & Operations
              </Link>
            </div>
          </div>
        </div>
      </div>
    </footer>
  );
}
