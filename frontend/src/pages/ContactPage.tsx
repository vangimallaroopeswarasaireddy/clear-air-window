import { useState } from "react";
import { Link } from "react-router-dom";
import {
  ArrowRight,
  ArrowUpRight,
  ChevronDown,
  GitBranch,
  HelpCircle,
  MessageSquareText,
  Users,
} from "lucide-react";
import { PageHeader } from "../components/common/PageHeader";
import { ButtonLink } from "../components/common/Button";
import { SITE_LINKS } from "../lib/siteLinks";

const FAQS = [
  {
    q: "What is the difference between Air Quality and Data Confidence?",
    a: "Air Quality describes estimated particulate concentration (PM2.5 in µg/m³ alongside an indicative India CPCB band). Data Confidence (0–100) describes how much reliable evidence supports that estimate based on station distance, observation age, pollutant completeness, source type, and station agreement. A fresh nearby station reading high PM2.5 still receives High confidence.",
  },
  {
    q: "Why do CPCB badges say 'Indicative CPCB'?",
    a: "Official India CPCB National AQI requires 24-hour averages for PM2.5 and PM10 (and 8-hour averages for CO and O₃) across at least 3 pollutants and 16 hours of data. Short-interval sensor readings are therefore always labelled as indicative CPCB band estimates and are never mixed with the US EPA AQI scale.",
  },
  {
    q: "Are Open-Meteo forecasts measured by a local station on campus?",
    a: "No. Open-Meteo Air Quality forecasts come from the Copernicus CAMS Global atmospheric model (~45 km grid resolution). Clear Air Window always badges forecast data as model_forecast or model_fallback so it is never mistaken for a local ground station.",
  },
  {
    q: "Does 'Simulate Stale (+4 hrs)' modify stored data in the database?",
    a: "No. Simulation controls on the Ground Comparison page pass stateless query parameters (ageOffsetMins and staleStationIds) to the API for live recalculation. Stored DynamoDB records remain completely unchanged.",
  },
  {
    q: "Does Clear Air Window guarantee that a ground or time slot is safe for exercise?",
    a: "No. Clear Air Window provides evidence-framed comparative guidance ('More favourable based on available evidence', 'Caution: additional verification recommended', or 'Insufficient reliable data') and never makes medical or health safety guarantees.",
  },
  {
    q: "How can I report a bug, question, or suggest a new campus ground?",
    a: "Open an issue in the public GitHub repository using the GitHub Issues link above. Please include the ground name, city, verified coordinates, or screenshots of any issue you observed.",
  },
] as const;

export function ContactPage() {
  const [openIndex, setOpenIndex] = useState<number | null>(0);

  return (
    <div className="space-y-12">
      <PageHeader
        eyebrow="Support & Resources"
        title="Contact & Support"
        description="Find verified project channels for reporting bugs, inspecting source code, and reviewing answers to common questions about Clear Air Window."
        actions={
          <ButtonLink to="/dashboard" variant="primary" size="md">
            <span>Return to Dashboard</span>
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </ButtonLink>
        }
      />

      {/* Verified Channels (Honest — No Fake Contact Form) */}
      <section className="space-y-4">
        <div className="grid grid-cols-1 gap-5 md:grid-cols-3">
          <a
            href={SITE_LINKS.githubRepo}
            target="_blank"
            rel="noopener noreferrer"
            className="group flex flex-col justify-between rounded-xl border border-stone-border bg-surface p-6 transition hover:border-forest-700"
          >
            <div className="space-y-3">
              <span className="flex h-10 w-10 items-center justify-center rounded-lg border border-sage-200 bg-sage-50 text-forest-800">
                <GitBranch className="h-5 w-5" aria-hidden="true" />
              </span>
              <h2 className="font-display text-base font-bold text-ink-900 group-hover:text-forest-800">
                GitHub Repository
              </h2>
              <p className="text-sm leading-relaxed text-ink-600">
                Browse the complete frontend, pure-Python scoring engine,
                OpenAPI 3.1 contract, AWS SAM template, and test reports.
              </p>
            </div>
            <span className="mt-5 inline-flex items-center gap-1 text-xs font-semibold text-forest-800">
              <span>Open repository</span>
              <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
            </span>
          </a>

          <a
            href={SITE_LINKS.githubIssues}
            target="_blank"
            rel="noopener noreferrer"
            className="group flex flex-col justify-between rounded-xl border border-stone-border bg-surface p-6 transition hover:border-forest-700"
          >
            <div className="space-y-3">
              <span className="flex h-10 w-10 items-center justify-center rounded-lg border border-sky-border bg-sky-tint text-sky-accent">
                <MessageSquareText className="h-5 w-5" aria-hidden="true" />
              </span>
              <h2 className="font-display text-base font-bold text-ink-900 group-hover:text-forest-800">
                Bug Reports &amp; Support Issues
              </h2>
              <p className="text-sm leading-relaxed text-ink-600">
                Report unexpected API behavior, request a campus ground
                addition, or ask technical questions publicly via GitHub Issues.
              </p>
            </div>
            <span className="mt-5 inline-flex items-center gap-1 text-xs font-semibold text-forest-800">
              <span>Open GitHub Issues</span>
              <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
            </span>
          </a>

          <Link
            to="/developers"
            className="group flex flex-col justify-between rounded-xl border border-stone-border bg-surface p-6 transition hover:border-forest-700"
          >
            <div className="space-y-3">
              <span className="flex h-10 w-10 items-center justify-center rounded-lg border border-stone-border bg-surface-muted text-ink-700">
                <Users className="h-5 w-5" aria-hidden="true" />
              </span>
              <h2 className="font-display text-base font-bold text-ink-900 group-hover:text-forest-800">
                Developer Profiles
              </h2>
              <p className="text-sm leading-relaxed text-ink-600">
                Meet the four developers behind Clear Air Window and connect
                with our team on GitHub.
              </p>
            </div>
            <span className="mt-5 inline-flex items-center gap-1 text-xs font-semibold text-forest-800">
              <span>View Developer Profiles</span>
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </span>
          </Link>
        </div>

        <p className="rounded-lg border border-stone-border bg-surface-muted/60 px-4 py-3 text-xs leading-relaxed text-ink-600">
          <strong className="text-ink-900">Direct communication note:</strong>{" "}
          Clear Air Window does not operate a contact-form email backend, so we
          do not display a simulated form. GitHub Issues is the verified,
          monitored channel for support inquiries and bug reports.
        </p>
      </section>

      {/* Frequently Asked Questions */}
      <section className="space-y-5">
        <div className="flex items-center gap-2">
          <HelpCircle className="h-5 w-5 text-forest-800" aria-hidden="true" />
          <h2 className="font-display text-xl font-bold text-ink-900 sm:text-2xl">
            Frequently Asked Questions
          </h2>
        </div>

        <div className="divide-y divide-stone-border rounded-xl border border-stone-border bg-surface">
          {FAQS.map((item, index) => {
            const isOpen = openIndex === index;
            const buttonId = `faq-trigger-${index}`;
            const panelId = `faq-panel-${index}`;
            return (
              <div key={item.q}>
                <h3>
                  <button
                    id={buttonId}
                    type="button"
                    onClick={() => setOpenIndex(isOpen ? null : index)}
                    aria-expanded={isOpen}
                    aria-controls={panelId}
                    className="flex w-full items-center justify-between gap-4 px-5 py-4 text-left font-sans text-sm font-semibold text-ink-900 transition hover:bg-canvas/70"
                  >
                    <span>{item.q}</span>
                    <ChevronDown
                      className={`h-4 w-4 shrink-0 text-ink-500 transition-transform ${
                        isOpen ? "rotate-180" : ""
                      }`}
                      aria-hidden="true"
                    />
                  </button>
                </h3>
                {isOpen && (
                  <div
                    id={panelId}
                    role="region"
                    aria-labelledby={buttonId}
                    className="px-5 pb-4 text-sm leading-relaxed text-ink-600"
                  >
                    {item.a}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </section>

      {/* Quick Links Back */}
      <section className="flex flex-wrap items-center gap-3 border-t border-stone-border pt-6">
        <ButtonLink to="/dashboard" variant="primary" size="md">
          Explore Live Dashboard
        </ButtonLink>
        <ButtonLink to="/methodology" variant="secondary" size="md">
          Data Sources &amp; Methodology
        </ButtonLink>
        <ButtonLink to="/about" variant="ghost" size="md">
          About Clear Air Window
        </ButtonLink>
      </section>
    </div>
  );
}
