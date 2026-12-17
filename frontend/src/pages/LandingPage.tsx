import { Link } from "react-router-dom";
import {
  Activity,
  ArrowRight,
  CheckCircle2,
  Clock,
  CloudSun,
  Compass,
  FlaskConical,
  GitCompare,
  Layers,
  MapPin,
  Radio,
  Scale,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import { getApiBaseUrl, getHealth, isApiConfigured } from "../lib/api";
import { useApiResource } from "../hooks/useApiResource";
import { formatIstDateTime } from "../lib/format";
import { ConfidenceBadge } from "../components/common/ConfidenceBadge";
import { CpcbBandBadge } from "../components/common/CpcbBandBadge";
import { FreshnessBadge } from "../components/common/FreshnessBadge";
import { SourceTypeBadge } from "../components/common/SourceTypeBadge";
import { VerdictBadge } from "../components/common/VerdictBadge";

const FEATURES = [
  {
    icon: ShieldCheck,
    title: "Decoupled Data Confidence (0–100)",
    description:
      "Every ground is scored on two separate axes: estimated PM2.5 (µg/m³) and monitoring evidence confidence. High pollution near a fresh station still gets High confidence — never conflated.",
  },
  {
    icon: Clock,
    title: "Stale-vs-Fresh Trap Protection",
    description:
      "Piecewise proximity and freshness curves plus strict hard caps prevent an hours-old or distant low reading from misleadingly beating a nearby, current monitoring station.",
  },
  {
    icon: CloudSun,
    title: "Ranked 2-Hour Practice Windows",
    description:
      "Hourly Open-Meteo CAMS Global forecasts (~45 km grid) surface favourable 2-hour windows while always labelling model forecasts separately from physical ground stations.",
  },
  {
    icon: FlaskConical,
    title: "Non-Destructive Live Simulation",
    description:
      "Simulate +4 hour stale readings or offline stations via stateless query parameters and watch confidence breakdowns and verdicts recalculate live without altering stored records.",
  },
] as const;

const HOW_IT_WORKS_STEPS = [
  {
    step: "01",
    title: "Scheduled Data Ingestion",
    description:
      "AWS EventBridge triggers a Python Lambda pipeline to fetch OpenAQ v3 ground-station observations and Open-Meteo CAMS forecasts into DynamoDB while preserving both observedAtUtc and ingestedAtUtc.",
    icon: Radio,
  },
  {
    step: "02",
    title: "Decoupled Confidence & PM2.5 Scoring",
    description:
      "A pure-Python scoring engine weights valid nearby stations for PM2.5 (µg/m³) and independently evaluates Proximity (35), Freshness (35), Completeness (15), Reliability (15), and Disagreement Penalty (-15).",
    icon: Layers,
  },
  {
    step: "03",
    title: "Fair Ground & Time-Slot Decision",
    description:
      "Compare 2–4 campus grounds side by side, inspect station connectors on the Leaflet map, review the audit trail, and act on evidence-framed verdicts instead of a single opaque AQI badge.",
    icon: Compass,
  },
] as const;

export function LandingPage() {
  const configured = isApiConfigured();
  const health = useApiResource((signal) => getHealth(signal), [], configured);

  return (
    <div className="space-y-14 pb-4">
      {/* Hero Section */}
      <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs sm:p-10">
        <div className="grid grid-cols-1 items-center gap-8 lg:grid-cols-12">
          <div className="space-y-5 lg:col-span-7">
            <div className="inline-flex items-center gap-2 rounded-full border border-teal-200 bg-teal-50 px-3 py-1 text-xs font-semibold text-teal-800">
              <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
              <span>AWS-Powered Environmental Intelligence</span>
            </div>

            <h1 className="text-3xl font-bold tracking-tight text-slate-900 sm:text-4xl">
              Choose the Right Window for Outdoor Activities
            </h1>

            <p className="max-w-2xl text-base leading-relaxed text-slate-600">
              Built for campus cricket captains and outdoor planners during
              winter smog. Clear Air Window pairs raw particulate concentrations
              (µg/m³) with an explicit monitoring confidence score so you know
              both what the air looks like and how much evidence backs it.
            </p>

            <div className="flex flex-wrap items-center gap-3 pt-1">
              <Link
                to="/dashboard"
                className="inline-flex items-center gap-2 rounded-lg bg-teal-700 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-teal-800"
              >
                Explore Dashboard
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
              <a
                href="#how-it-works"
                className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-5 py-2.5 text-sm font-semibold text-slate-700 transition hover:bg-slate-50"
              >
                Learn How It Works
              </a>
              <Link
                to="/compare"
                className="inline-flex items-center gap-1.5 rounded-lg px-3 py-2.5 text-sm font-semibold text-teal-800 transition hover:bg-teal-50"
              >
                <GitCompare className="h-4 w-4" aria-hidden="true" />
                Compare Grounds
              </Link>
            </div>

            {/* Subtle live API readiness pill */}
            <div className="flex flex-wrap items-center gap-3 pt-2 text-xs text-slate-500">
              {configured && health.data ? (
                <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-1 font-medium text-emerald-800">
                  <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                  Live API Connected ({health.data.region} ·{" "}
                  {health.data.storageBackend})
                  {health.data.lastIngestUtc
                    ? ` · Last ingest ${formatIstDateTime(health.data.lastIngestUtc)}`
                    : ""}
                </span>
              ) : configured && health.loading ? (
                <span className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-slate-50 px-2.5 py-1 font-medium text-slate-600">
                  <Activity className="h-3.5 w-3.5" aria-hidden="true" />
                  Checking API at {getApiBaseUrl()}...
                </span>
              ) : (
                <span className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-slate-50 px-2.5 py-1 font-medium text-slate-600">
                  <Activity className="h-3.5 w-3.5" aria-hidden="true" />
                  API Endpoint:{" "}
                  {configured ? getApiBaseUrl() : "Set VITE_API_BASE_URL in .env.local"}
                </span>
              )}
            </div>
          </div>

          {/* Conceptual Stale-vs-Fresh Explainer Card (Explicitly Labelled Illustrative) */}
          <div className="rounded-xl border border-slate-200 bg-slate-50 p-5 lg:col-span-5">
            <div className="mb-3 flex items-center justify-between gap-2">
              <h2 className="text-xs font-bold uppercase tracking-wider text-slate-700">
                Why Confidence Matters
              </h2>
              <span className="rounded bg-slate-200 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-slate-700">
                Concept Example
              </span>
            </div>
            <p className="mb-4 text-xs leading-relaxed text-slate-600">
              A naive “lowest number wins” app picks an outdated, distant
              sensor. Clear Air Window evaluates both axes separately:
            </p>

            <div className="space-y-3">
              <div className="rounded-lg border border-slate-200 bg-white p-3.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-bold text-slate-900">
                    Case A: Nearby Fresh Monitor
                  </span>
                  <ConfidenceBadge band="HIGH" />
                </div>
                <p className="mt-1.5 text-xs text-slate-600">
                  Station ~1 km away, reported minutes ago →{" "}
                  <strong className="text-slate-800">High confidence</strong>{" "}
                  even when PM2.5 is elevated.
                </p>
                <div className="mt-2 flex flex-wrap gap-1.5">
                  <FreshnessBadge tier="VERY_FRESH" />
                  <SourceTypeBadge sourceType="ground_station" />
                </div>
              </div>

              <div className="rounded-lg border border-amber-200 bg-white p-3.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-bold text-slate-900">
                    Case B: Distant Hours-Old Reading
                  </span>
                  <ConfidenceBadge band="LOW" />
                </div>
                <p className="mt-1.5 text-xs text-slate-600">
                  Station far away or &gt;6 hours old →{" "}
                  <strong className="text-slate-800">Low confidence</strong>{" "}
                  hard-capped so stale numbers never masquerade as reliable.
                </p>
                <div className="mt-2 flex flex-wrap gap-1.5">
                  <FreshnessBadge tier="STALE" />
                  <VerdictBadge verdict="CAUTION" label="Caution: verify first" />
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Feature Cards */}
      <section className="space-y-5">
        <div className="space-y-1">
          <p className="text-xs font-semibold uppercase tracking-wider text-teal-700">
            Platform Capabilities
          </p>
          <h2 className="text-xl font-bold tracking-tight text-slate-900 sm:text-2xl">
            Designed for Fair, Evidence-Backed Decisions
          </h2>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {FEATURES.map((feature) => {
            const Icon = feature.icon;
            return (
              <article
                key={feature.title}
                className="flex flex-col rounded-xl border border-slate-200 bg-white p-5 shadow-xs transition hover:border-teal-200"
              >
                <div className="mb-3 flex h-10 w-10 items-center justify-center rounded-lg bg-teal-50 text-teal-700">
                  <Icon className="h-5 w-5" aria-hidden="true" />
                </div>
                <h3 className="text-sm font-bold text-slate-900">
                  {feature.title}
                </h3>
                <p className="mt-2 text-xs leading-relaxed text-slate-600">
                  {feature.description}
                </p>
              </article>
            );
          })}
        </div>
      </section>

      {/* How It Works */}
      <section
        id="how-it-works"
        className="scroll-mt-20 space-y-5 rounded-2xl border border-slate-200 bg-white p-6 shadow-xs sm:p-8"
      >
        <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
          <div className="space-y-1">
            <p className="text-xs font-semibold uppercase tracking-wider text-teal-700">
              How It Works
            </p>
            <h2 className="text-xl font-bold tracking-tight text-slate-900 sm:text-2xl">
              From Sensor Readings to Transparent Recommendations
            </h2>
          </div>
          <Link
            to="/methodology"
            className="inline-flex items-center gap-1 text-xs font-semibold text-teal-700 hover:text-teal-800 hover:underline"
          >
            Read full scoring formulas
            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </Link>
        </div>

        <div className="grid grid-cols-1 gap-5 md:grid-cols-3">
          {HOW_IT_WORKS_STEPS.map((item) => {
            const Icon = item.icon;
            return (
              <div
                key={item.step}
                className="rounded-xl border border-slate-200 bg-slate-50/70 p-5"
              >
                <div className="mb-3 flex items-center justify-between">
                  <span className="font-mono text-xs font-bold text-teal-700">
                    STEP {item.step}
                  </span>
                  <Icon className="h-4 w-4 text-slate-500" aria-hidden="true" />
                </div>
                <h3 className="text-sm font-bold text-slate-900">
                  {item.title}
                </h3>
                <p className="mt-2 text-xs leading-relaxed text-slate-600">
                  {item.description}
                </p>
              </div>
            );
          })}
        </div>
      </section>

      {/* Data Transparency Section */}
      <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs sm:p-8">
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <div className="space-y-2 lg:col-span-5">
            <div className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-sky-700">
              <Scale className="h-4 w-4" aria-hidden="true" />
              <span>Data Transparency</span>
            </div>
            <h2 className="text-xl font-bold tracking-tight text-slate-900">
              Honest Sources, Scales &amp; Timestamps
            </h2>
            <p className="text-sm leading-relaxed text-slate-600">
              Clear Air Window never fabricates historical curves, hides stale
              observations, or declares any outdoor ground “medically safe.”
              Every screen surfaces the exact provenance behind each figure.
            </p>
            <div className="flex flex-wrap gap-2 pt-2">
              <Link
                to="/map"
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-50"
              >
                <MapPin className="h-3.5 w-3.5 text-teal-700" aria-hidden="true" />
                Inspect Station Map
              </Link>
              <Link
                to="/methodology"
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-50"
              >
                Methodology &amp; Limits
              </Link>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:col-span-7">
            <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4">
              <h3 className="text-xs font-bold uppercase tracking-wide text-slate-800">
                Ground Stations vs. Forecasts
              </h3>
              <p className="mt-1.5 text-xs leading-relaxed text-slate-600">
                Physical readings come from OpenAQ v3 stations. Hourly forecasts
                come from Open-Meteo CAMS Global (~45 km grid) and are always
                tagged as{" "}
                <code className="font-mono text-[11px]">model_forecast</code> or{" "}
                <code className="font-mono text-[11px]">model_fallback</code>.
              </p>
            </div>

            <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4">
              <h3 className="text-xs font-bold uppercase tracking-wide text-slate-800">
                India CPCB Scale Honesty
              </h3>
              <p className="mt-1.5 text-xs leading-relaxed text-slate-600">
                Raw µg/m³ leads every card. Short-interval CPCB badges are
                always labelled indicative (official CPCB NAQI requires 24-hr
                PM2.5/PM10 averages) and never mixed with US EPA AQI.
              </p>
              <div className="mt-2">
                <CpcbBandBadge
                  cpcb={{
                    band: "Indicative Only",
                    aqiRange: "N/A",
                    scale: "INDIA_CPCB_INDICATIVE",
                    isIndicativeEstimate: true,
                    disclaimer:
                      "Short-interval indicative CPCB band estimate; official NAQI uses 24-hour averages.",
                  }}
                />
              </div>
            </div>

            <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4">
              <h3 className="text-xs font-bold uppercase tracking-wide text-slate-800">
                Separate Timestamps
              </h3>
              <p className="mt-1.5 text-xs leading-relaxed text-slate-600">
                Every observation preserves{" "}
                <code className="font-mono text-[11px]">observedAtUtc</code>{" "}
                (when the sensor measured) separately from{" "}
                <code className="font-mono text-[11px]">ingestedAtUtc</code>{" "}
                (when our AWS pipeline fetched it).
              </p>
            </div>

            <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4">
              <h3 className="text-xs font-bold uppercase tracking-wide text-slate-800">
                Evidence-Framed Guidance
              </h3>
              <p className="mt-1.5 text-xs leading-relaxed text-slate-600">
                Verdicts state whether a ground is{" "}
                <em>“More favourable based on available evidence”</em>, requires
                caution, or has insufficient data — never a health or safety
                claim.
              </p>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
