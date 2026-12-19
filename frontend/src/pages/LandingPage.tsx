import { Link } from "react-router-dom";
import {
  ArrowRight,
  BarChart3,
  CalendarClock,
  Check,
  Clock,
  Compass,
  GitCompare,
  Layers,
  MapPin,
  Radio,
  Scale,
  ShieldCheck,
  Wind,
} from "lucide-react";
import { getHealth, getHealthPath, isApiConfigured } from "../lib/api";
import { useApiResource } from "../hooks/useApiResource";
import { useGrounds } from "../hooks/useGrounds";
import { formatIstDateTime } from "../lib/format";
import { ButtonLink } from "../components/common/Button";
import { ConfidenceBadge } from "../components/common/ConfidenceBadge";
import { CpcbBandBadge } from "../components/common/CpcbBandBadge";
import { FreshnessBadge } from "../components/common/FreshnessBadge";
import { AtmosphericWindowVisual } from "../components/home/AtmosphericWindowVisual";
import { LivePlatformPreview } from "../components/home/LivePlatformPreview";

const OVERVIEW_BLOCKS = [
  {
    icon: Wind,
    title: "Understand Air Quality",
    description:
      "Lead with raw PM2.5 concentrations in µg/m³ alongside indicative India CPCB bands and exact sensor observation timestamps.",
    to: "/dashboard",
    cta: "Open Dashboard",
  },
  {
    icon: GitCompare,
    title: "Compare Campus Grounds",
    description:
      "Evaluate 2 to 4 outdoor grounds side by side across pollution concentration, station proximity, freshness, and factor breakdowns.",
    to: "/compare",
    cta: "Compare Grounds",
  },
  {
    icon: BarChart3,
    title: "Explore Environmental Trends",
    description:
      "Review real ingested station history without synthetic backfill alongside Open-Meteo CAMS hourly forecast trajectories.",
    to: "/analytics",
    cta: "View Analytics",
  },
  {
    icon: CalendarClock,
    title: "Discover Activity Windows",
    description:
      "Inspect ranked 2-hour forecast practice slots and a complete audit trail explaining every evidence-framed recommendation.",
    to: "/recommendations",
    cta: "Inspect Audit Trail",
  },
] as const;

const WORKFLOW_STEPS = [
  {
    step: "01",
    icon: Radio,
    title: "Collect environmental observations",
    description:
      "A scheduled AWS pipeline collects ground-station readings from OpenAQ v3 and hourly forecasts from Open-Meteo CAMS Global.",
  },
  {
    step: "02",
    icon: ShieldCheck,
    title: "Evaluate data freshness and confidence",
    description:
      "Each ground is scored independently on station proximity, observation age, pollutant completeness, source type, and station agreement.",
  },
  {
    step: "03",
    icon: Layers,
    title: "Analyze ground conditions and forecasts",
    description:
      "Distance- and recency-weighted PM2.5 estimates are paired with hourly CAMS windows while preserving strict source separation.",
  },
  {
    step: "04",
    icon: Compass,
    title: "Present understandable activity-window insights",
    description:
      "View clear evidence-framed verdicts, station weights, and missing-data disclosures so captains can make informed outdoor decisions.",
  },
] as const;

const WHY_POINTS = [
  {
    title: "Confidence-aware insights",
    detail:
      "Separates how polluted the air appears from how trustworthy the monitoring evidence actually is.",
  },
  {
    title: "Ground-specific information",
    detail:
      "Computes exact Haversine distances from each campus ground to surrounding OpenAQ stations rather than using a single city-wide average.",
  },
  {
    title: "Observation freshness upfront",
    detail:
      "Always displays when the physical sensor last recorded a measurement separately from when the platform retrieved it.",
  },
  {
    title: "Transparent recommendations",
    detail:
      "Surfaces every confidence point breakdown, active hard cap, station weight share, and missing-data disclosure.",
  },
  {
    title: "Easy-to-understand environmental data",
    detail:
      "Built for real outdoor planners and students — clear language, raw µg/m³ units, and honest evidence-framed guidance.",
  },
] as const;

export function LandingPage() {
  const configured = isApiConfigured();
  const health = useApiResource(
    (signal, { forceRefresh }) => getHealth(signal, { forceRefresh }),
    [],
    configured,
    { cachePath: configured ? getHealthPath() : null },
  );
  const groundsQuery = useGrounds({ enabled: configured });
  const liveGrounds = groundsQuery.data?.grounds ?? [];

  return (
    <div className="space-y-20 py-2 sm:py-4">
      {/* Section 1 — Hero */}
      <section className="grid grid-cols-1 items-center gap-10 lg:grid-cols-12 lg:gap-12">
        <div className="space-y-6 lg:col-span-7">
          <p className="text-xs font-semibold uppercase tracking-[0.14em] text-forest-700">
            Environmental Intelligence for Campus Outdoor Planning
          </p>

          <h1 className="font-display text-3xl font-bold tracking-tight text-ink-900 sm:text-4xl lg:text-[2.75rem] lg:leading-[1.12]">
            Find the Right Window for Every Outdoor Moment.
          </h1>

          <p className="max-w-xl text-base leading-relaxed text-ink-600 sm:text-[17px]">
            Clear Air Window helps you understand campus air quality, compare
            outdoor locations, and identify more suitable times for outdoor
            activities using environmental data and confidence-aware insights.
          </p>

          <div className="flex flex-wrap items-center gap-3 pt-1">
            <ButtonLink to="/dashboard" variant="primary" size="lg">
              <span>Explore Dashboard</span>
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </ButtonLink>
            <a
              href="#how-it-works"
              className="inline-flex items-center justify-center gap-2 rounded-lg border border-stone-strong bg-surface px-5 py-2.5 text-sm font-semibold text-ink-900 transition-colors hover:bg-surface-muted/70"
            >
              Discover How It Works
            </a>
          </div>

          {/* Quiet, factual live status indicator when backend responds */}
          {configured && health.data && (
            <div className="flex flex-wrap items-center gap-2.5 pt-2 text-xs text-ink-500">
              <span className="inline-flex items-center gap-1.5 font-medium text-forest-800">
                <span
                  className="h-2 w-2 rounded-full bg-forest-600"
                  aria-hidden="true"
                />
                Live AWS API Connected
              </span>
              <span aria-hidden="true">·</span>
              <span className="font-mono">{health.data.region}</span>
              {health.data.lastIngestUtc && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="tabular-nums">
                    Latest ingest {formatIstDateTime(health.data.lastIngestUtc)}
                  </span>
                </>
              )}
            </div>
          )}
        </div>

        <div className="lg:col-span-5">
          <AtmosphericWindowVisual
            grounds={liveGrounds}
            loading={groundsQuery.loading}
          />
        </div>
      </section>

      {/* Section 2 — Platform Overview */}
      <section className="space-y-8 border-t border-stone-border pt-14">
        <div className="max-w-2xl space-y-2">
          <p className="text-xs font-semibold uppercase tracking-[0.12em] text-forest-700">
            Platform Overview
          </p>
          <h2 className="font-display text-2xl font-bold tracking-tight text-ink-900 sm:text-3xl">
            Everything Needed to Evaluate Outdoor Conditions Fairly
          </h2>
          <p className="text-sm leading-relaxed text-ink-600">
            Designed around the real challenge campus cricket teams face during
            winter smog: deciding between grounds whose nearest sensors vary
            widely in distance and recency.
          </p>
        </div>

        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {OVERVIEW_BLOCKS.map((item) => {
            const Icon = item.icon;
            return (
              <article
                key={item.title}
                className="flex flex-col justify-between rounded-xl border border-stone-border bg-surface p-5 shadow-[0_1px_2px_rgba(20,58,47,0.04)] transition-colors hover:border-sage-600/60"
              >
                <div className="space-y-3">
                  <div className="flex h-10 w-10 items-center justify-center rounded-lg border border-sage-200 bg-sage-50 text-forest-800">
                    <Icon className="h-5 w-5" aria-hidden="true" />
                  </div>
                  <h3 className="font-display text-base font-bold text-ink-900">
                    {item.title}
                  </h3>
                  <p className="text-sm leading-relaxed text-ink-600">
                    {item.description}
                  </p>
                </div>

                <Link
                  to={item.to}
                  className="mt-5 inline-flex items-center gap-1.5 text-xs font-semibold text-forest-800 hover:text-forest-900 hover:underline"
                >
                  <span>{item.cta}</span>
                  <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                </Link>
              </article>
            );
          })}
        </div>
      </section>

      {/* Section 3 — How It Works */}
      <section
        id="how-it-works"
        className="scroll-mt-24 space-y-8 rounded-2xl border border-stone-border bg-surface p-6 shadow-[0_1px_2px_rgba(20,58,47,0.04)] sm:p-10"
      >
        <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div className="max-w-2xl space-y-1.5">
            <p className="text-xs font-semibold uppercase tracking-[0.12em] text-forest-700">
              How It Works
            </p>
            <h2 className="font-display text-2xl font-bold tracking-tight text-ink-900 sm:text-3xl">
              Four Transparent Steps From Sensor to Decision
            </h2>
          </div>
          <Link
            to="/methodology"
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-forest-800 hover:underline"
          >
            Read full methodology
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Link>
        </div>

        <ol className="grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-4">
          {WORKFLOW_STEPS.map((item) => {
            const Icon = item.icon;
            return (
              <li
                key={item.step}
                className="rounded-xl border border-stone-border bg-canvas/70 p-5"
              >
                <div className="flex items-center justify-between">
                  <span className="font-mono text-xs font-semibold text-forest-700">
                    STEP {item.step}
                  </span>
                  <Icon
                    className="h-4 w-4 text-sage-600"
                    aria-hidden="true"
                  />
                </div>
                <h3 className="font-display mt-3 text-sm font-bold text-ink-900">
                  {item.title}
                </h3>
                <p className="mt-2 text-xs leading-relaxed text-ink-600">
                  {item.description}
                </p>
              </li>
            );
          })}
        </ol>
      </section>

      {/* Section 4 — Why Clear Air Window? */}
      <section className="grid grid-cols-1 gap-8 border-t border-stone-border pt-14 lg:grid-cols-12 lg:gap-12">
        <div className="space-y-4 lg:col-span-5">
          <p className="text-xs font-semibold uppercase tracking-[0.12em] text-forest-700">
            Why Clear Air Window?
          </p>
          <h2 className="font-display text-2xl font-bold tracking-tight text-ink-900 sm:text-3xl">
            Built to Avoid the Stale-Data Trap
          </h2>
          <p className="text-sm leading-relaxed text-ink-600">
            Standard air-quality apps flatten patchy monitoring networks into a
            single colour badge. When one campus ground sits beside a fresh
            reference monitor and another depends on a distant reading from
            hours ago, a simple “lowest number wins” rule misleads decision
            makers.
          </p>
          <div className="pt-2">
            <ButtonLink to="/about" variant="secondary" size="md">
              Read About the Project
            </ButtonLink>
          </div>
        </div>

        <div className="divide-y divide-stone-border rounded-xl border border-stone-border bg-surface lg:col-span-7">
          {WHY_POINTS.map((point) => (
            <div key={point.title} className="flex items-start gap-3.5 p-4 sm:p-5">
              <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-md bg-sage-100 text-forest-800">
                <Check className="h-3.5 w-3.5" aria-hidden="true" />
              </span>
              <div>
                <h3 className="font-display text-sm font-bold text-ink-900">
                  {point.title}
                </h3>
                <p className="mt-1 text-xs leading-relaxed text-ink-600">
                  {point.detail}
                </p>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Section 5 — Platform Features Preview (Real Live Components) */}
      <div className="border-t border-stone-border pt-14">
        <LivePlatformPreview
          grounds={liveGrounds}
          loading={groundsQuery.loading}
        />
      </div>

      {/* Section 6 — Data Transparency */}
      <section className="space-y-8 border-t border-stone-border pt-14">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div className="max-w-2xl space-y-1.5">
            <p className="text-xs font-semibold uppercase tracking-[0.12em] text-sky-accent">
              Data Transparency
            </p>
            <h2 className="font-display text-2xl font-bold tracking-tight text-ink-900 sm:text-3xl">
              Three Distinct Signals, Never Conflated
            </h2>
            <p className="text-sm leading-relaxed text-ink-600">
              Every card separates particulate concentration, evidence quality,
              and measurement age — and never claims an outdoor ground or window
              is medically safe.
            </p>
          </div>

          <div className="flex flex-wrap gap-2">
            <ButtonLink to="/map" variant="secondary" size="sm">
              <MapPin className="h-3.5 w-3.5" aria-hidden="true" />
              Inspect Station Map
            </ButtonLink>
            <ButtonLink to="/methodology" variant="ghost" size="sm">
              Methodology &amp; Limits
            </ButtonLink>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
          <article className="space-y-3 rounded-xl border border-stone-border bg-surface p-5">
            <div className="flex items-center gap-2 text-ink-900">
              <Scale className="h-4 w-4 text-forest-800" aria-hidden="true" />
              <h3 className="font-display text-sm font-bold">
                1. Air-Quality Category
              </h3>
            </div>
            <p className="text-xs leading-relaxed text-ink-600">
              Raw PM2.5 in <strong>µg/m³</strong> leads every reading. Any
              short-interval CPCB category badge is explicitly labelled{" "}
              <em>indicative</em> (official India CPCB NAQI requires 24-hour
              averages) and never mixed with US EPA AQI.
            </p>
            <CpcbBandBadge
              cpcb={{
                band: "Indicative Only",
                aqiRange: "N/A",
                scale: "INDIA_CPCB_INDICATIVE",
                isIndicativeEstimate: true,
                disclaimer:
                  "Indicative CPCB band estimate on short-interval readings.",
              }}
            />
          </article>

          <article className="space-y-3 rounded-xl border border-stone-border bg-surface p-5">
            <div className="flex items-center gap-2 text-ink-900">
              <ShieldCheck
                className="h-4 w-4 text-sky-accent"
                aria-hidden="true"
              />
              <h3 className="font-display text-sm font-bold">
                2. Data Confidence (0–100)
              </h3>
            </div>
            <p className="text-xs leading-relaxed text-ink-600">
              Measures how much reliable monitoring evidence supports an
              estimate (proximity, freshness, completeness, station type, and
              station agreement) — completely independent of pollution severity.
            </p>
            <div className="flex flex-wrap gap-1.5">
              <ConfidenceBadge band="HIGH" />
              <ConfidenceBadge band="LOW" />
            </div>
          </article>

          <article className="space-y-3 rounded-xl border border-stone-border bg-surface p-5">
            <div className="flex items-center gap-2 text-ink-900">
              <Clock className="h-4 w-4 text-forest-800" aria-hidden="true" />
              <h3 className="font-display text-sm font-bold">
                3. Observation Freshness &amp; Source
              </h3>
            </div>
            <p className="text-xs leading-relaxed text-ink-600">
              Preserves the physical sensor observation timestamp separately
              from platform retrieval time, and labels Open-Meteo CAMS (~45 km
              grid) explicitly as a model forecast or fallback rather than a
              local station.
            </p>
            <div className="flex flex-wrap gap-1.5">
              <FreshnessBadge tier="VERY_FRESH" />
              <FreshnessBadge tier="STALE" />
            </div>
          </article>
        </div>
      </section>

      {/* Section 7 — Call to Action */}
      <section className="rounded-2xl border border-forest-800 bg-forest-900 px-6 py-10 text-white sm:px-10 sm:py-12">
        <div className="flex flex-col gap-6 lg:flex-row lg:items-center lg:justify-between">
          <div className="max-w-2xl space-y-2">
            <p className="font-mono text-xs uppercase tracking-[0.14em] text-sage-200">
              Start Exploring
            </p>
            <h2 className="font-display text-2xl font-bold tracking-tight text-white sm:text-3xl">
              Check Live Campus Conditions and Confidence Scores
            </h2>
            <p className="text-sm leading-relaxed text-sage-200/90">
              Open the dashboard to inspect current observations, compare 2–4
              grounds side by side, or test the +4 hour stale-data simulation.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <Link
              to="/dashboard"
              className="inline-flex items-center justify-center gap-2 rounded-lg bg-white px-5 py-2.5 text-sm font-semibold text-forest-950 transition hover:bg-sage-100"
            >
              <span>Explore Dashboard</span>
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
            <Link
              to="/features"
              className="inline-flex items-center justify-center gap-2 rounded-lg border border-sage-200/40 bg-forest-800 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-forest-700"
            >
              Explore All Features
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
}
