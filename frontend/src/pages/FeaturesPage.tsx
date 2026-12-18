import { Link } from "react-router-dom";
import {
  ArrowRight,
  BarChart3,
  BookOpen,
  Compass,
  GitCompare,
  LayoutDashboard,
  MapPin,
  ShieldAlert,
  ShieldCheck,
} from "lucide-react";
import { PageHeader } from "../components/common/PageHeader";
import { ButtonLink } from "../components/common/Button";

interface FeatureItem {
  icon: typeof LayoutDashboard;
  category: string;
  title: string;
  description: string;
  value: string;
  to: string;
  cta: string;
}

const CORE_FEATURES: FeatureItem[] = [
  {
    icon: LayoutDashboard,
    category: "Live Monitoring",
    title: "Air Quality Monitoring",
    description:
      "Inspect current campus ground cards leading with raw PM2.5 concentrations in µg/m³, indicative India CPCB category labels, observation age, and nearest station distances.",
    value:
      "Eliminates scale ambiguity by keeping raw particulate measurements upfront and never mixing US EPA and India CPCB scales.",
    to: "/dashboard",
    cta: "Open Dashboard",
  },
  {
    icon: GitCompare,
    category: "Decision Support",
    title: "Campus Ground Comparison",
    description:
      "Compare 2 to 4 outdoor grounds side by side across PM2.5 estimates, confidence scores, Proximity/Freshness/Completeness/Reliability/Disagreement bars, and stateless +4 hour stale-data simulations.",
    value:
      "Prevents outdated or distant low readings from unfairly outranking nearby, up-to-date reference monitors.",
    to: "/compare",
    cta: "Compare Grounds",
  },
  {
    icon: MapPin,
    category: "Geospatial Context",
    title: "Interactive Environmental Map",
    description:
      "Explore verified campus ground coordinates alongside nearby OpenAQ monitoring stations, ground-to-station distance connectors (km), freshness-coded markers, and station metadata popups.",
    value:
      "Makes spatial coverage gaps immediately visible so you can see exactly how close each monitoring station sits.",
    to: "/map",
    cta: "Open Interactive Map",
  },
  {
    icon: BarChart3,
    category: "Trends & Forecasts",
    title: "Historical Analytics",
    description:
      "Review real ingested PM2.5 and PM10 station time series (with honest empty states whenever history is sparse), Open-Meteo CAMS hourly forecast trends, and decoupled ground comparison bar charts.",
    value:
      "Shows genuine temporal patterns without ever inventing or synthetically backfilling missing historical readings.",
    to: "/analytics",
    cta: "Explore Analytics",
  },
  {
    icon: ShieldCheck,
    category: "Evidence Scoring",
    title: "Confidence-Aware Insights",
    description:
      "Every ground receives a transparent 0–100 confidence score computed from proximity, observation freshness, pollutant completeness, source reliability, station disagreement, and hard-cap guardrails.",
    value:
      "Tells you how much evidence backs an estimate independently of whether pollution is low or elevated.",
    to: "/compare",
    cta: "Inspect Confidence Breakdown",
  },
  {
    icon: Compass,
    category: "Window Selection",
    title: "Activity Window Recommendations",
    description:
      "View ranked 2-hour CAMS forecast practice slots paired with a complete recommendation audit trail: plain-language rationale, station contribution weights, active hard caps, and missing-data disclosures.",
    value:
      "Explains why one option is more favourable based on available evidence without making unsupported medical safety claims.",
    to: "/recommendations",
    cta: "View Recommendation Audit",
  },
  {
    icon: BookOpen,
    category: "Provenance",
    title: "Data Sources and Methodology",
    description:
      "Inspect the exact Haversine weighting formula, piecewise confidence curves, four hard-cap guardrails, India CPCB 6-band reference table, OpenAQ vs. Open-Meteo CAMS provenance, and known limitations.",
    value:
      "Every calculation is openly documented so students, captains, and reviewers can audit how verdicts are produced.",
    to: "/methodology",
    cta: "Read Methodology",
  },
];

export function FeaturesPage() {
  return (
    <div className="space-y-10">
      <PageHeader
        eyebrow="Platform Capabilities"
        title="Features Built for Clear, Honest Environmental Decisions"
        description="Every feature listed below is implemented and connected to Clear Air Window's live AWS backend. Explore any capability directly."
        actions={
          <ButtonLink to="/dashboard" variant="primary" size="md">
            <span>Explore Dashboard</span>
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </ButtonLink>
        }
      />

      <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
        {CORE_FEATURES.map((feature) => {
          const Icon = feature.icon;
          return (
            <article
              key={feature.title}
              className="flex flex-col justify-between rounded-xl border border-stone-border bg-surface p-6 shadow-[0_1px_2px_rgba(20,58,47,0.04)]"
            >
              <div className="space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="flex h-10 w-10 items-center justify-center rounded-lg border border-sage-200 bg-sage-50 text-forest-800">
                    <Icon className="h-5 w-5" aria-hidden="true" />
                  </span>
                  <span className="font-mono text-[11px] font-medium uppercase tracking-wider text-ink-500">
                    {feature.category}
                  </span>
                </div>

                <h2 className="font-display text-lg font-bold text-ink-900">
                  {feature.title}
                </h2>

                <p className="text-sm leading-relaxed text-ink-600">
                  {feature.description}
                </p>

                <p className="rounded-lg border border-stone-border bg-canvas/70 px-3.5 py-2.5 text-xs leading-relaxed text-ink-700">
                  <strong className="text-ink-900">Why it matters:</strong>{" "}
                  {feature.value}
                </p>
              </div>

              <div className="mt-5 border-t border-stone-border pt-4">
                <Link
                  to={feature.to}
                  className="inline-flex items-center gap-1.5 text-sm font-semibold text-forest-800 hover:text-forest-900 hover:underline"
                >
                  <span>{feature.cta}</span>
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </Link>
              </div>
            </article>
          );
        })}
      </div>

      {/* Operations Note */}
      <section className="flex flex-col gap-4 rounded-xl border border-stone-border bg-surface p-6 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-start gap-3">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-surface-muted text-ink-700">
            <ShieldAlert className="h-5 w-5" aria-hidden="true" />
          </span>
          <div className="space-y-1">
            <h2 className="font-display text-base font-bold text-ink-900">
              Operations &amp; Ground Registry (Admin)
            </h2>
            <p className="max-w-2xl text-xs leading-relaxed text-ink-600">
              Platform maintainers can also inspect public API health, review
              scheduled OpenAQ/Open-Meteo ingestion logs, and manage campus
              grounds using an authenticated <code className="font-mono">X-Admin-Key</code>{" "}
              session.
            </p>
          </div>
        </div>
        <ButtonLink to="/admin" variant="secondary" size="sm">
          Open Admin &amp; Operations
        </ButtonLink>
      </section>
    </div>
  );
}
