import {
  AlertOctagon,
  AlertTriangle,
  BookOpen,
  Clock,
  CloudSun,
  Compass,
  Radio,
  Scale,
  ShieldCheck,
} from "lucide-react";
import { PageHeader } from "../components/common/PageHeader";
import { ConfidenceBadge } from "../components/common/ConfidenceBadge";
import { FreshnessBadge } from "../components/common/FreshnessBadge";
import { SourceTypeBadge } from "../components/common/SourceTypeBadge";
import { VerdictBadge } from "../components/common/VerdictBadge";

const CPCB_TABLE = [
  { band: "Good", aqi: "0–50", pm25: "0–30", pm10: "0–50" },
  { band: "Satisfactory", aqi: "51–100", pm25: "31–60", pm10: "51–100" },
  {
    band: "Moderately polluted (Moderate)",
    aqi: "101–200",
    pm25: "61–90",
    pm10: "101–250",
  },
  { band: "Poor", aqi: "201–300", pm25: "91–120", pm10: "251–350" },
  { band: "Very poor", aqi: "301–400", pm25: "121–250", pm10: "351–430" },
  { band: "Severe", aqi: "401–500", pm25: "> 250", pm10: "> 430" },
] as const;

const SCORING_FACTORS = [
  {
    factor: "Proximity (P)",
    max: "35 pts",
    rule: "Piecewise linear on nearest valid station distance d (km): ≤1 km → 1.00; 1–5 → 1.00→0.80; 5–15 → 0.80→0.35; 15–25 → 0.35→0.10; 25–50 → 0.10→0.00; >50 km → 0.00.",
  },
  {
    factor: "Freshness (F)",
    max: "35 pts",
    rule: "Piecewise linear on observation age dt (min): ≤30 (VERY_FRESH) → 1.00; 30–60 (FRESH) → 1.00→0.85; 60–180 (AGING) → 0.85→0.40; 180–360 (STALE) → 0.40→0.10; >360 (EXPIRED) → 0.00; missing or future (< -5 min) → 0.00.",
  },
  {
    factor: "Completeness (M)",
    max: "15 pts",
    rule: "PM2.5: +7.0 pts, PM10: +3.0 pts, each of {NO₂, SO₂, CO, O₃}: +1.25 pts (capped at 15.0 pts).",
  },
  {
    factor: "Source Reliability (R)",
    max: "15 pts",
    rule: "Reference monitor (isMonitor=true): 15.0; verified stationary non-reference sensor: 9.0; CAMS_GLOBAL model forecast fallback: 6.0; unverified metadata: 3.0.",
  },
  {
    factor: "Disagreement Penalty (D_pen)",
    max: "0 to -15 pts",
    rule: "If ≥2 non-expired stations (dt ≤180 min, d ≤15 km) have spread = max − min > 25 µg/m³ and rel = spread / max(mean, 10) > 0.35, deduct min(15, 15 × (rel − 0.35) / 0.65).",
  },
] as const;

const HARD_CAPS = [
  {
    condition: "Missing observedAtUtc",
    effect: "F = 0; final confidence score capped at 20 (INSUFFICIENT)",
  },
  {
    condition: "Missing both PM2.5 and PM10",
    effect: "Final confidence score capped at 25 (INSUFFICIENT)",
  },
  {
    condition: "Nearest valid observation age > 360 min (EXPIRED)",
    effect: "F = 0; final confidence score capped at 35 (LOW)",
  },
  {
    condition: "No ground stations within 50 km",
    effect:
      "Falls back to Open-Meteo CAMS ~45 km grid forecast; capped at 35 (LOW)",
  },
] as const;

const TEST_VECTORS = [
  {
    scenario: "0.8 km, 15 min, PM2.5+PM10+4 gases, reference",
    p: "35.00",
    f: "35.00",
    m: "15.00",
    r: "15.00",
    dpen: "0.00",
    final: "100 (HIGH)",
  },
  {
    scenario: "12 km, 240 min, PM2.5+PM10, reference",
    p: "16.98",
    f: "10.50",
    m: "10.00",
    r: "15.00",
    dpen: "0.00",
    final: "52 (MEDIUM)",
  },
  {
    scenario: "18 km, 300 min, PM2.5 only, reference",
    p: "9.63",
    f: "7.00",
    m: "7.00",
    r: "15.00",
    dpen: "0.00",
    final: "39 (LOW)",
  },
  {
    scenario: "1.5 km, 420 min (7 hr), PM2.5+PM10, reference",
    p: "34.13",
    f: "0.00",
    m: "10.00",
    r: "15.00",
    dpen: "0.00",
    final: "Capped 35 (LOW)",
  },
  {
    scenario: "No station ≤50 km; Open-Meteo fallback (~45 km, 120 min, all 6)",
    p: "0.00",
    f: "21.88",
    m: "15.00",
    r: "6.00",
    dpen: "0.00",
    final: "Capped 35 (LOW)",
  },
  {
    scenario: "Conflicting fresh pair (1.0 km, 15 min, 40 vs 110 µg/m³)",
    p: "35.00",
    f: "35.00",
    m: "10.00",
    r: "15.00",
    dpen: "-13.46",
    final: "82 (HIGH, flagged)",
  },
  {
    scenario: "Missing timestamp (1.0 km, PM2.5 only, reference)",
    p: "35.00",
    f: "0.00",
    m: "7.00",
    r: "15.00",
    dpen: "0.00",
    final: "Capped 20 (INSUFFICIENT)",
  },
] as const;

export function MethodologyPage() {
  return (
    <div className="space-y-8">
      <PageHeader
        eyebrow="Transparency, Formulas & Standards"
        title="Data Sources & Methodology"
        description="Complete documentation of our upstream air-quality providers, India CPCB indicative scale, decoupled confidence scoring rules (backend/core), forecast methodology, and known platform limitations."
      />

      {/* 1. Data Sources */}
      <section className="space-y-4 rounded-xl border border-stone-border bg-surface p-5 shadow-[0_1px_2px_rgba(20,58,47,0.04)] sm:p-6">
        <div className="flex items-center gap-2 border-b border-stone-border pb-3">
          <BookOpen className="h-4 w-4 text-forest-800" aria-hidden="true" />
          <h2 className="font-display text-base font-bold text-ink-900">
            1. Verified Data Sources &amp; Provenance
          </h2>
        </div>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <article className="space-y-2.5 rounded-xl border border-stone-border bg-canvas/75 p-4 text-xs">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="inline-flex items-center gap-1.5 font-display text-sm font-bold text-ink-900">
                <Radio className="h-4 w-4 text-forest-800" aria-hidden="true" />
                OpenAQ API v3
              </h3>
              <SourceTypeBadge sourceType="ground_station" />
            </div>
            <p className="leading-relaxed text-ink-600">
              Primary source for physical ground-station observations (
              <code className="font-mono text-[11px] text-ink-900">
                https://api.openaq.org/v3
              </code>
              , authenticated server-side with{" "}
              <code className="font-mono text-[11px] text-ink-900">X-API-Key</code>). Polled
              centrally via a scheduled AWS Lambda function (never per user
              request) within the free General tier (60 req/min, 2,000 req/hr),
              respecting HTTP 429 and{" "}
              <code className="font-mono text-[11px] text-ink-900">x-ratelimit-*</code>{" "}
              headers.
            </p>
            <p className="text-[11px] text-ink-500">
              Upstream station owners are preserved and attributed per record.
            </p>
          </article>

          <article className="space-y-2.5 rounded-xl border border-sky-border bg-sky-tint/55 p-4 text-xs">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="inline-flex items-center gap-1.5 font-display text-sm font-bold text-ink-900">
                <CloudSun
                  className="h-4 w-4 text-sky-accent"
                  aria-hidden="true"
                />
                Open-Meteo Air Quality API (CAMS Global)
              </h3>
              <SourceTypeBadge sourceType="model_forecast" />
            </div>
            <p className="leading-relaxed text-ink-700">
              Used for hourly practice-window forecasts and gap-fill fallback
              when no ground station sits within 50 km. Backed by Copernicus{" "}
              <strong className="font-semibold text-ink-900">CAMS Global</strong> atmospheric composition forecasts (
              <code className="font-mono text-[11px] text-ink-900">0.4°</code> resolution,{" "}
              <strong className="font-semibold text-ink-900">~45 km grid</strong>, updated every 12 hours, non-commercial
              Open-Access tier).
            </p>
            <p className="rounded-lg border border-sky-border bg-surface px-3 py-2 text-[11px] font-semibold text-ink-900">
              Important: Open-Meteo CAMS forecasts are always tagged{" "}
              <code className="font-mono text-sky-accent">model_forecast</code> or{" "}
              <code className="font-mono text-sky-accent">model_fallback</code> — never
              presented as a local ground station.
            </p>
          </article>
        </div>
      </section>

      {/* 2. PM2.5 Weighting & Freshness */}
      <section className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <div className="space-y-3 rounded-xl border border-stone-border bg-surface p-5 shadow-[0_1px_2px_rgba(20,58,47,0.04)] sm:p-6">
          <h2 className="font-display text-base font-bold text-ink-900">
            2. PM2.5 Measurements &amp; Weighted Estimate
          </h2>
          <p className="text-xs leading-relaxed text-ink-600">
            Every card leads with raw particulate concentrations in{" "}
            <strong className="font-semibold text-ink-900">µg/m³</strong> rather than an opaque composite AQI number.
            Distances are computed using the Haversine formula (Earth radius{" "}
            <code className="font-mono text-ink-900">R = 6371.0088 km</code>). Over valid,
            non-expired stations (<code className="font-mono text-ink-900">age ≤ 360 min</code>
            , <code className="font-mono text-ink-900">pm25 ≠ null</code>):
          </p>
          <pre className="overflow-x-auto rounded-lg border border-forest-800 bg-forest-950 p-3.5 font-mono text-xs text-sage-100">
{`w_i = (1 / (d_i + 0.5)^2) * exp(-age_min_i / 120)
estimated_pm25 = sum(w_i * pm25_i) / sum(w_i)`}
          </pre>
          <p className="text-xs leading-relaxed text-ink-600">
            Normalized weighting shares (<code className="font-mono text-ink-900">w_i / sum(w_i)</code>)
            are shown transparently in the Recommendation Audit Trail and are{" "}
            <strong className="font-semibold text-ink-900">never</strong> fed into the confidence score.
          </p>
        </div>

        <div className="space-y-3 rounded-xl border border-stone-border bg-surface p-5 shadow-[0_1px_2px_rgba(20,58,47,0.04)] sm:p-6">
          <div className="flex items-center gap-2">
            <Clock className="h-4 w-4 text-forest-800" aria-hidden="true" />
            <h2 className="font-display text-base font-bold text-ink-900">
              3. Observation Freshness &amp; Timestamps
            </h2>
          </div>
          <p className="text-xs leading-relaxed text-ink-600">
            Every observation strictly stores and displays{" "}
            <code className="font-mono text-ink-900">observedAtUtc</code> (when the physical
            sensor recorded the sample) separately from{" "}
            <code className="font-mono text-ink-900">ingestedAtUtc</code> (when our AWS
            ingestor fetched it). Freshness depends strictly on{" "}
            <code className="font-mono text-ink-900">observedAtUtc</code>:
          </p>
          <div className="flex flex-wrap gap-2 pt-1">
            <FreshnessBadge tier="VERY_FRESH" />
            <FreshnessBadge tier="FRESH" />
            <FreshnessBadge tier="AGING" />
            <FreshnessBadge tier="STALE" />
            <FreshnessBadge tier="EXPIRED" />
          </div>
          <p className="text-xs leading-relaxed text-ink-600">
            Timestamps more than 5 minutes in the future are flagged and receive{" "}
            <code className="font-mono text-ink-900">F = 0</code> so clock-skewed feeds
            cannot inflate confidence.
          </p>
        </div>
      </section>

      {/* 4. India CPCB Categories */}
      <section className="space-y-4 rounded-xl border border-stone-border bg-surface p-5 shadow-[0_1px_2px_rgba(20,58,47,0.04)] sm:p-6">
        <div className="flex items-center gap-2 border-b border-stone-border pb-3">
          <Scale className="h-4 w-4 text-sky-accent" aria-hidden="true" />
          <h2 className="font-display text-base font-bold text-ink-900">
            4. India CPCB National AQI Reference (Strict Scale Separation)
          </h2>
        </div>

        <p className="text-xs leading-relaxed text-ink-600">
          India’s Central Pollution Control Board (CPCB) defines six bands
          capped at 500, officially computed from{" "}
          <strong className="font-semibold text-ink-900">24-hour averages</strong> for PM2.5, PM10, NO₂, SO₂, NH₃, and
          Pb (<strong className="font-semibold text-ink-900">8-hour averages</strong> for CO and O₃), requiring ≥3
          pollutants (including PM2.5 or PM10) and ≥16 hours of data. Therefore,
          every CPCB category badge on short-interval readings in this platform
          is explicitly labelled an{" "}
          <strong className="font-semibold text-ink-900">indicative CPCB band estimate</strong>.
        </p>

        <div className="overflow-x-auto rounded-lg border border-stone-border">
          <table className="min-w-full divide-y divide-stone-border text-left text-xs">
            <thead className="bg-canvas font-semibold uppercase tracking-wide text-ink-500">
              <tr>
                <th className="px-3.5 py-2.5">CPCB Band</th>
                <th className="px-3.5 py-2.5">AQI Range</th>
                <th className="px-3.5 py-2.5">
                  PM2.5 <span className="normal-case">(24 h, µg/m³)</span>
                </th>
                <th className="px-3.5 py-2.5">
                  PM10 <span className="normal-case">(24 h, µg/m³)</span>
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-stone-border/70 bg-surface text-ink-700">
              {CPCB_TABLE.map((row) => (
                <tr key={row.band} className="transition-colors hover:bg-canvas/60">
                  <td className="px-3.5 py-2.5 font-semibold text-ink-900">
                    {row.band}
                  </td>
                  <td className="px-3.5 py-2.5 font-mono tabular-nums">{row.aqi}</td>
                  <td className="px-3.5 py-2.5 font-mono tabular-nums">{row.pm25}</td>
                  <td className="px-3.5 py-2.5 font-mono tabular-nums">{row.pm10}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="rounded-lg border border-amber-300 bg-amber-50/75 p-3.5 text-xs leading-relaxed text-amber-950">
          <strong>Why India CPCB and US EPA AQI are never mixed:</strong> Under
          the May 2024 US EPA update, US “Good” ends at 9.0 µg/m³ (24-hr PM2.5)
          versus CPCB’s 30 µg/m³. A 24-hr PM2.5 of 50 µg/m³ maps to{" "}
          <strong>83 (Satisfactory)</strong> on CPCB versus{" "}
          <strong>137 (Unhealthy for Sensitive Groups)</strong> on US EPA.
        </div>
      </section>

      {/* 5. Confidence Scoring & Hard Caps */}
      <section className="space-y-4 rounded-xl border border-stone-border bg-surface p-5 shadow-[0_1px_2px_rgba(20,58,47,0.04)] sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-stone-border pb-3">
          <div className="flex items-center gap-2">
            <ShieldCheck
              className="h-4 w-4 text-forest-800"
              aria-hidden="true"
            />
            <h2 className="font-display text-base font-bold text-ink-900">
              5. Decoupled Confidence Score (0–100)
            </h2>
          </div>
          <div className="flex flex-wrap gap-1.5">
            <ConfidenceBadge band="HIGH" />
            <ConfidenceBadge band="MEDIUM" />
            <ConfidenceBadge band="LOW" />
            <ConfidenceBadge band="INSUFFICIENT" />
          </div>
        </div>

        <p className="text-xs leading-relaxed text-ink-600">
          The Confidence Score is an{" "}
          <strong className="font-semibold text-ink-900">interpretable heuristic data-quality indicator</strong>, not a
          calibrated statistical probability and not a health/safety score.
          Bands: <code className="font-mono text-ink-900">HIGH (75–100)</code> ·{" "}
          <code className="font-mono text-ink-900">MEDIUM (50–74)</code> ·{" "}
          <code className="font-mono text-ink-900">LOW (25–49)</code> ·{" "}
          <code className="font-mono text-ink-900">INSUFFICIENT (0–24)</code>.
        </p>

        <div className="overflow-x-auto rounded-lg border border-stone-border">
          <table className="min-w-full divide-y divide-stone-border text-left text-xs">
            <thead className="bg-canvas font-semibold uppercase tracking-wide text-ink-500">
              <tr>
                <th className="px-3.5 py-2.5">Factor</th>
                <th className="px-3.5 py-2.5 whitespace-nowrap">Max Points</th>
                <th className="px-3.5 py-2.5">Rule / Formula</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-stone-border/70 bg-surface text-ink-700">
              {SCORING_FACTORS.map((item) => (
                <tr key={item.factor} className="transition-colors hover:bg-canvas/60">
                  <td className="px-3.5 py-2.5 font-semibold whitespace-nowrap text-ink-900">
                    {item.factor}
                  </td>
                  <td className="px-3.5 py-2.5 font-mono whitespace-nowrap tabular-nums">
                    {item.max}
                  </td>
                  <td className="px-3.5 py-2.5 leading-relaxed">{item.rule}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="space-y-2 rounded-xl border border-amber-300 bg-amber-50/60 p-4">
          <h3 className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide text-amber-950">
            <AlertOctagon className="h-4 w-4 text-amber-700" aria-hidden="true" />
            Hard-Cap Guardrails (Prevent False Confidence)
          </h3>
          <ul className="space-y-1.5 text-xs text-amber-950">
            {HARD_CAPS.map((cap) => (
              <li key={cap.condition}>
                • <strong>{cap.condition}</strong> → {cap.effect}
              </li>
            ))}
          </ul>
        </div>

        <div className="space-y-2 pt-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-[11px] font-bold uppercase tracking-wider text-ink-600">
              Analytical Unit-Test Vectors (Reference Only)
            </h3>
            <span className="rounded-md border border-stone-border bg-canvas px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-ink-600">
              Specification Examples — Not Live Readings
            </span>
          </div>
          <div className="overflow-x-auto rounded-lg border border-stone-border">
            <table className="min-w-full divide-y divide-stone-border text-left text-xs">
              <thead className="bg-canvas font-semibold text-ink-500">
                <tr>
                  <th className="px-3.5 py-2.5">Scenario</th>
                  <th className="px-2.5 py-2.5">P</th>
                  <th className="px-2.5 py-2.5">F</th>
                  <th className="px-2.5 py-2.5">M</th>
                  <th className="px-2.5 py-2.5">R</th>
                  <th className="px-2.5 py-2.5">D_pen</th>
                  <th className="px-3.5 py-2.5">Final (Band)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-border/70 bg-surface font-mono text-ink-700 tabular-nums">
                {TEST_VECTORS.map((v) => (
                  <tr key={v.scenario} className="transition-colors hover:bg-canvas/60">
                    <td className="px-3.5 py-2 font-sans">{v.scenario}</td>
                    <td className="px-2.5 py-2">{v.p}</td>
                    <td className="px-2.5 py-2">{v.f}</td>
                    <td className="px-2.5 py-2">{v.m}</td>
                    <td className="px-2.5 py-2">{v.r}</td>
                    <td className="px-2.5 py-2">{v.dpen}</td>
                    <td className="px-3.5 py-2 font-sans font-semibold whitespace-nowrap text-ink-900">
                      {v.final}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </section>

      {/* 6. Verdicts & Limitations */}
      <section className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <div className="space-y-3 rounded-xl border border-stone-border bg-surface p-5 shadow-[0_1px_2px_rgba(20,58,47,0.04)] sm:p-6">
          <div className="flex items-center gap-2">
            <Compass className="h-4 w-4 text-forest-800" aria-hidden="true" />
            <h2 className="font-display text-base font-bold text-ink-900">
              6. Recommendation Verdicts
            </h2>
          </div>
          <div className="space-y-3 text-xs text-ink-600">
            <div className="space-y-1">
              <VerdictBadge verdict="MORE_FAVOURABLE" />
              <p className="leading-relaxed">
                Winner has confidence ≥50, no active hard cap, and either lower
                PM2.5 (delta ≥10 µg/m³ or ≥15%) with comparable/higher
                confidence, or similar PM2.5 with higher confidence (delta ≥15).
              </p>
            </div>
            <div className="space-y-1">
              <VerdictBadge verdict="CAUTION" />
              <p className="leading-relaxed">
                Confidence 25–49, lower-PM2.5 ground trails by ≥20 confidence
                points (stale-data trap), |D_pen| &gt; 5, or indicative CPCB
                band reaches Poor / Very Poor / Severe (PM2.5 ≥91 µg/m³).
              </p>
            </div>
            <div className="space-y-1">
              <VerdictBadge verdict="INSUFFICIENT" />
              <p className="leading-relaxed">
                Confidence &lt;25, missing timestamp, missing both PM2.5 and
                PM10, or upstream outage with no usable fallback (
                <code className="font-mono text-ink-900">winnerGroundId = null</code>).
              </p>
            </div>
          </div>
        </div>

        <div className="space-y-3 rounded-xl border border-stone-border bg-surface p-5 shadow-[0_1px_2px_rgba(20,58,47,0.04)] sm:p-6">
          <div className="flex items-center gap-2">
            <AlertTriangle
              className="h-4 w-4 text-amber-700"
              aria-hidden="true"
            />
            <h2 className="font-display text-base font-bold text-ink-900">
              7. Known Limitations
            </h2>
          </div>
          <ul className="space-y-2.5 text-xs leading-relaxed text-ink-600">
            <li>
              • <strong className="font-semibold text-ink-900">Uneven station coverage:</strong> OpenAQ reference
              station density varies significantly across Indian cities and
              towns.
            </li>
            <li>
              • <strong className="font-semibold text-ink-900">Coarse forecast grid:</strong> Open-Meteo’s ~45 km CAMS
              Global grid smooths hyper-local spikes (such as nearby traffic,
              dust, or construction next to a ground).
            </li>
            <li>
              • <strong className="font-semibold text-ink-900">Heuristic weights:</strong> Confidence weights are
              transparent heuristics designed for interpretability rather than
              statistically calibrated probabilities.
            </li>
            <li>
              • <strong className="font-semibold text-ink-900">Short-interval readings:</strong> Real-time or hourly
              readings are not official 24-hour CPCB National AQI averages.
            </li>
            <li>
              • <strong className="font-semibold text-ink-900">No medical advice:</strong> Clear Air Window never
              declares any outdoor ground or time slot medically safe or
              healthy.
            </li>
          </ul>
        </div>
      </section>
    </div>
  );
}
