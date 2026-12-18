import { Link } from "react-router-dom";
import { PageHeader } from "../components/common/PageHeader";
import { SITE_LINKS } from "../lib/siteLinks";

export function TermsPage() {
  return (
    <div className="space-y-8">
      <PageHeader
        eyebrow="Legal Information"
        title="Terms & Conditions"
        description="Effective December 2026. Please review how Clear Air Window should be used and the inherent limitations of environmental sensor and forecast data."
      />

      <div className="max-w-3xl space-y-6 rounded-xl border border-stone-border bg-surface p-6 text-sm leading-relaxed text-ink-600 sm:p-8">
        <section className="space-y-2">
          <h2 className="font-display text-base font-bold text-ink-900">
            1. Platform Purpose
          </h2>
          <p>
            Clear Air Window is an informational environmental-intelligence web
            application created for Winter Hacks 2026 to help students, campus
            captains, and outdoor planners compare nearby air-quality readings
            alongside monitoring evidence confidence and hourly model forecasts.
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="font-display text-base font-bold text-ink-900">
            2. No Medical Advice or Safety Guarantee
          </h2>
          <p>
            Clear Air Window never guarantees that any outdoor location, sports
            ground, or time slot is medically safe or healthy. Recommendation
            labels (<em>“More favourable based on available evidence”</em>,{" "}
            <em>“Caution: additional verification recommended”</em>, and{" "}
            <em>“Insufficient reliable data”</em>) summarize relative data
            evidence only and do not constitute medical, athletic, or regulatory
            advice.
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="font-display text-base font-bold text-ink-900">
            3. Environmental &amp; Forecast Data Limitations
          </h2>
          <ul className="list-disc space-y-1.5 pl-5">
            <li>
              Ground observations are collected via OpenAQ API v3 and depend on
              upstream station availability, calibration, and reporting
              schedules.
            </li>
            <li>
              Hourly forecasts come from Open-Meteo Air Quality (Copernicus CAMS
              Global, ~45 km resolution) and smooth over localized pollution
              spikes such as road dust, idling traffic, or nearby construction.
            </li>
            <li>
              India CPCB National AQI labels displayed on short-interval
              readings are <strong>indicative estimates</strong>; official CPCB
              NAQI values require 24-hour averages for PM2.5/PM10 (8-hour
              averages for CO/O₃).
            </li>
            <li>
              Confidence scores (0–100) are interpretable heuristics, not
              calibrated statistical probabilities.
            </li>
          </ul>
        </section>

        <section className="space-y-2">
          <h2 className="font-display text-base font-bold text-ink-900">
            4. Acceptable Use &amp; Rate Limits
          </h2>
          <p>
            You agree to use this platform lawfully and refrain from automated
            scraping, denial-of-service traffic, or attempting unauthorized
            access to administrative endpoints (
            <code className="font-mono text-xs">/v1/admin/*</code> and{" "}
            <code className="font-mono text-xs">POST/PUT/DELETE /v1/grounds</code>
            ). Upstream Open-Meteo Air Quality forecasts are provided under
            non-commercial Open-Access terms.
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="font-display text-base font-bold text-ink-900">
            5. User Responsibilities
          </h2>
          <p>
            You remain solely responsible for verifying local on-ground
            conditions, weather, visibility, and personal health considerations
            (especially for sensitive groups or respiratory conditions) before
            engaging in outdoor activity.
          </p>
        </section>

        <section className="space-y-2 border-t border-stone-border pt-5">
          <h2 className="font-display text-base font-bold text-ink-900">
            6. Questions &amp; Project Reference
          </h2>
          <p>
            For questions regarding these terms or data methodology, review{" "}
            <Link
              to="/methodology"
              className="font-semibold text-forest-800 hover:underline"
            >
              Data Sources &amp; Methodology
            </Link>{" "}
            or open an issue in the{" "}
            <a
              href={SITE_LINKS.githubIssues}
              target="_blank"
              rel="noopener noreferrer"
              className="font-semibold text-forest-800 hover:underline"
            >
              GitHub repository
            </a>
            .
          </p>
        </section>
      </div>
    </div>
  );
}
