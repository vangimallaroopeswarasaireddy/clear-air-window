import { Link } from "react-router-dom";
import { PageHeader } from "../components/common/PageHeader";
import { SITE_LINKS } from "../lib/siteLinks";

export function PrivacyPage() {
  return (
    <div className="space-y-8">
      <PageHeader
        eyebrow="Legal Information"
        title="Privacy Policy"
        description="Effective December 2026. An accurate, transparent description of what Clear Air Window does and does not collect or process."
      />

      <div className="max-w-3xl space-y-6 rounded-xl border border-stone-border bg-surface p-6 text-sm leading-relaxed text-ink-600 sm:p-8">
        <section className="space-y-2">
          <h2 className="font-display text-base font-bold text-ink-900">
            1. Information We Do Not Collect
          </h2>
          <p>
            Clear Air Window is a public informational web application. For
            regular visitors, the frontend does not require user accounts, does
            not ask for your name or email address, does not request browser GPS
            geolocation permissions, and does not embed third-party advertising
            or behavioral analytics trackers.
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="font-display text-base font-bold text-ink-900">
            2. API Requests &amp; Infrastructure Logs
          </h2>
          <p>
            When you browse pages such as Dashboard, Ground Comparison, Map,
            Analytics, or Recommendations, your browser sends standard HTTPS{" "}
            <code className="font-mono text-xs">GET</code> requests to the
            configured Clear Air Window API (hosted on Amazon API Gateway and
            AWS Lambda in <code className="font-mono text-xs">ap-southeast-2</code>
            ). Standard cloud hosting and API infrastructure (AWS Amplify and
            CloudWatch Logs with 7-day log retention) may process technical
            request metadata such as timestamps, request paths, HTTP status
            codes, and generated request IDs for operational reliability.
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="font-display text-base font-bold text-ink-900">
            3. Admin Session Handling (
            <code className="font-mono text-sm">/admin</code>)
          </h2>
          <p>
            Authorized maintainers who use the Admin &amp; Operations page enter
            an <code className="font-mono text-xs">X-Admin-Key</code> header
            credential verified server-side. By default, that key is held only
            in React memory for the current page session. If the maintainer
            explicitly checks the optional tab persistence box, the key is
            stored solely in browser{" "}
            <code className="font-mono text-xs">sessionStorage</code> for that
            single tab (never in{" "}
            <code className="font-mono text-xs">localStorage</code>) and is
            removed immediately when clicking <em>Lock &amp; Clear Key</em> or
            closing the browser tab.
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="font-display text-base font-bold text-ink-900">
            4. Third-Party Resources Loaded by the Browser
          </h2>
          <ul className="list-disc space-y-1.5 pl-5">
            <li>
              <strong>OpenStreetMap Tiles:</strong> Opening the Interactive
              Map loads map tiles directly from OpenStreetMap servers subject to
              OpenStreetMap’s tile usage policies.
            </li>
            <li>
              <strong>Google Fonts:</strong> Display and body fonts (Plus
              Jakarta Sans, DM Sans, IBM Plex Mono) are fetched from Google
              Fonts.
            </li>
            <li>
              <strong>Air-Quality Data:</strong> OpenAQ v3 and Open-Meteo APIs
              are polled server-side by a scheduled AWS Lambda function — your
              browser does not contact those upstream providers directly.
            </li>
          </ul>
        </section>

        <section className="space-y-2 border-t border-stone-border pt-5">
          <h2 className="font-display text-base font-bold text-ink-900">
            5. Contact &amp; Source Inspection
          </h2>
          <p>
            Because the entire codebase is open for review, you can inspect the
            exact network and storage implementation in our{" "}
            <a
              href={SITE_LINKS.githubRepo}
              target="_blank"
              rel="noopener noreferrer"
              className="font-semibold text-forest-800 hover:underline"
            >
              GitHub repository
            </a>{" "}
            or raise privacy questions via{" "}
            <Link
              to="/contact"
              className="font-semibold text-forest-800 hover:underline"
            >
              Contact &amp; Support
            </Link>
            .
          </p>
        </section>
      </div>
    </div>
  );
}
