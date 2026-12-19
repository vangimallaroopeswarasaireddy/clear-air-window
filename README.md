# Clear Air Window

**An AWS-Powered, Confidence-Aware Environmental Intelligence Platform for Outdoor Activity Planning**

Built for **Winter Hacks 2026** (Event 03 of the Bharat Builds Tour by WeMakeDevs & AWS Builder Center, December 17–20, 2026).

| Item | Details |
| :--- | :--- |
| **Event** | Winter Hacks 2026 — Dec 17 (8:00 AM IST) to Dec 20 (midnight IST) |
| **Repository** | https://github.com/vangimallaroopeswarasaireddy/clear-air-window |
| **Live Web App** | https://clear-air-window-axt9ih.amplify.app (Dashboard: https://clear-air-window-axt9ih.amplify.app/dashboard) |
| **API Base URL** | `https://<api-id>.execute-api.ap-southeast-2.amazonaws.com` *(placeholder format — set `VITE_API_BASE_URL` from your deployed SAM `HttpApiUrl` output without trailing `/v1`; `frontend/src/lib/api.ts` appends `/v1/...`)* |
| **Demo Video (< 3 min)** | Pending YouTube upload (public or unlisted, < 3:00) |
| **AWS Region** | `ap-southeast-2` (Asia Pacific — Sydney) |
| **Pilot Metro** | **Chennai & Delhi-NCR (Both)** |

---

## Table of Contents

1. [Project Overview](#1-project-overview)
2. [Problem Statement & Core Hard Part](#2-problem-statement--core-hard-part)
3. [Key Features & UI Screens](#3-key-features--ui-screens)
4. [System & AWS Cloud Architecture](#4-system--aws-cloud-architecture)
5. [Verified Data Sources & Regulatory Standards](#5-verified-data-sources--regulatory-standards)
6. [Confidence Scoring & Recommendation Engine](#6-confidence-scoring--recommendation-engine)
7. [DynamoDB Single-Table Design](#7-dynamodb-single-table-design)
8. [REST API Contract (`/v1`)](#8-rest-api-contract-v1)
9. [Repository Structure](#9-repository-structure)
10. [Local Development Setup (Windows Command Prompt & PowerShell)](#10-local-development-setup-windows-command-prompt--powershell)
11. [AWS Deployment & Teardown](#11-aws-deployment--teardown)
12. [Testing & 12 Edge-Case Matrix](#12-testing--12-edge-case-matrix)
13. [Security, Privacy & Cost Guardrails](#13-security-privacy--cost-guardrails)
14. [Team Ownership & Workflow](#14-team-ownership--workflow)
15. [Demo Video Plan & Submission Checklist](#15-demo-video-plan--submission-checklist)
16. [Known Limitations, Roadmap & AI Tools Used](#16-known-limitations-roadmap--ai-tools-used)
17. [Attribution & References](#17-attribution--references)

---

## 1. Project Overview

**Clear Air Window** helps a campus cricket captain pick a practice ground and time slot during winter smog by comparing nearby air-quality readings alongside when each station last reported and how close it sits to the ground.

Instead of showing a bare AQI badge, the platform evaluates every ground on **two separate axes**:

1. **Estimated particulate concentration (`µg/m³`, primarily PM2.5)** — weighted by distance and recency, with coarse model forecast fallback explicitly labeled.
2. **Data Confidence Score (`0–100`)** — an interpretable heuristic data-quality indicator explaining *how much evidence backs that estimate*, completely decoupled from pollution severity.

A nearby, fresh station reporting `210 µg/m³` PM2.5 receives **High confidence** and **Poor** indicative air quality; a distant, hours-old station reporting `45 µg/m³` receives **Low confidence** even though the concentration looks cleaner. Clear Air Window never declares an outdoor ground or time slot "medically safe."

---

## 2. Problem Statement & Core Hard Part

> **The hard part:** Making a useful, fair comparison when one ground has a monitoring station next door reporting fresh data, and another relies only on a distant reading from hours ago.

Consumer AQI apps commonly flatten heterogeneous station networks into a single number without surfacing spatial gap, observation age, or missing pollutants. Naive "lowest number wins" logic rewards stale or distant sensors. Clear Air Window solves this with:

- **Decoupled scoring** — data confidence never conflates with air quality, and normalized weighting shares (`w_i / sum(w_i)`) are never fed into the confidence score.
- **Separate timestamps** — `observedAtUtc` (source measurement time) is preserved separately from `ingestedAtUtc` (retrieval time).
- **Scale honesty** — raw concentrations (`µg/m³`) lead every card; indicative India CPCB bands are never mixed with the US EPA AQI scale.
- **Non-destructive live simulation** — query parameters (`staleStationIds`, `ageOffsetMins`) let judges simulate stale (`+4 hrs`) or offline stations and watch verdicts shift live without mutating DynamoDB records.

---

## 3. Key Features & UI Screens

Built with **React**, **TypeScript** (`strict: true`), **Vite**, **Tailwind CSS**, **Recharts**, and **Leaflet** (`15` routes total: `/` plus `7` operational workspace screens and `7` public information/legal pages):

| # | Screen / Route | Purpose |
| :--- | :--- | :--- |
| 1 | **Landing Page (`/`)** | Introduces the stale-vs-fresh trap, architecture summary, live campus snapshot preview, and entry to the dashboard. |
| 2 | **Dashboard (`/dashboard`)** | Seeded ground cards with PM2.5 (`µg/m³`), observation age, station distance, Confidence Badge, indicative CPCB band, best 2-hour forecast slot, and recommendation summary. |
| 3 | **Ground Comparison (`/compare` — Hero Screen)** | Side-by-side comparison (`2–4` grounds), factor breakdown bars (`P / F / M / R / D_pen`), and **Simulation Controls** (*Simulate Stale +4 hrs* / *Simulate Offline Station*) clearly badged `SIMULATION ACTIVE — STORED DATA UNCHANGED`. |
| 4 | **Interactive Map (`/map` — Leaflet)** | Cricket grounds, monitoring stations, ground-to-station distance connectors (`km`), freshness/confidence markers, and popups. |
| 5 | **Environmental Analytics (`/analytics` — Recharts)** | Trends built **strictly from real ingested observations** (shows an honest empty state if insufficient history exists — no fabricated historical curves). |
| 6 | **Recommendation Detail (`/recommendations`)** | Complete audit trail: outcome rationale, station weights, missing-data disclosures, and CPCB guidance context. |
| 7 | **Data Sources & Methodology (`/methodology`)** | Exact piecewise formulas, hard-cap table, provider attribution, and CPCB vs. US EPA scale warning. |
| 8 | **Admin & Operations (`/admin`)** | Ground CRUD and ingestion health logs gated by `X-Admin-Key` (validated server-side via `/v1/admin/ingestion-status`; held only in React state or tab `sessionStorage`, never hardcoded). |
| 9–15 | **Public Info & Legal Routes** | `/features`, `/about`, `/contact`, `/developers`, `/terms`, `/privacy`, and `/credits` (Team `RUDRA-HV5CR8` attribution, source credits, non-medical terms, and privacy disclosures). |

---

## 4. System & AWS Cloud Architecture

All AWS resources target **`ap-southeast-2` (Sydney)** and are managed as code via **AWS SAM** (`infra/template.yaml`).

```mermaid
flowchart TB
    U["Captain / Judge Browser<br/>Desktop & Mobile"]

    subgraph GH["CI/CD"]
        REPO["GitHub Repository<br/>(main / feature branches)"]
        GHA["GitHub Actions<br/>(ruff, pytest, tsc, vite build)"]
    end

    subgraph AWS["AWS Cloud — ap-southeast-2 (Sydney)"]
        AMP["AWS Amplify Hosting<br/>(React + TS + Vite SPA)"]
        APIGW["Amazon API Gateway<br/>(HTTP API · CORS · Stage Throttle)"]
        API["AWS Lambda — ApiFunction<br/>(Python 3.12 · FastAPI + Mangum)"]
        EBS["Amazon EventBridge Scheduler<br/>(ScheduleV2 · rate 5–30 min)"]
        ING["AWS Lambda — IngestorFunction<br/>(Python 3.12 · Ingestion Pipeline)"]
        DDB[("Amazon DynamoDB<br/>ClearAirTable · Single-Table")]
        SSM["SSM Parameter Store<br/>(Standard · SecureString)"]
        CW["CloudWatch Logs<br/>(7-Day Retention)"]
    end

    subgraph EXT["External Verified Providers"]
        OAQ["OpenAQ API v3<br/>(Ground Stations)"]
        OM["Open-Meteo Air Quality API<br/>(CAMS ~45 km Forecasts)"]
    end

    REPO -->|Auto-Deploy| AMP
    REPO --> GHA
    U -->|HTTPS| AMP
    U -->|REST JSON| APIGW
    APIGW --> API
    API -->|Query + GROUND CRUD| DDB
    API --> CW
    SSM -.->|Admin key param name| API
    SSM -.->|OpenAQ key param name| ING
    EBS -->|Async Trigger| ING
    ING -->|X-API-Key| OAQ
    ING -->|Hourly Forecast| OM
    ING -->|Idempotent Put/BatchWrite| DDB
    ING --> CW
```

### AWS Services & Free Tier Footprint

| Service | Configuration in Clear Air Window | Published Free Tier / Pricing Basis |
| :--- | :--- | :--- |
| **AWS Lambda** | Two `python3.12` functions (`ApiFunction`, `IngestorFunction`) | Free tier: `1 million` requests/mo + `400,000 GB-seconds`/mo (`$0.20/M` requests, `$0.00001667/GB-s` after) |
| **Amazon DynamoDB** | `ClearAirTable`, Standard class, Provisioned `5 RCU / 5 WCU`, TTL on `ttl` | Permanent free tier (per Region, per payer account): `25 WCUs`, `25 RCUs`, `25 GB` storage |
| **Amazon EventBridge Scheduler** | `ScheduleV2` (`rate(5 minutes)` 4-ground cycle, `rate(30 minutes)` dev) | Free tier: `14 million` invocations/mo at no cost |
| **Amazon API Gateway (HTTP API)** | CORS limited to Amplify + localhost; stage throttle `10 req/s`, burst `20` | `$1.00/M` requests for first 300M/mo (`$0.90/M` above) — chosen over REST API (`$3.50/M` for first 333M/mo; caching adds from `$0.02/hr` for `0.5 GB`) |
| **AWS Amplify** | GitHub-connected SPA hosting for `frontend/` | Basic plan `$0/mo`: up to `25` apps (`2` environments each), `5 vCPU-hrs` compute, `400 GB-hrs` memory, `100 GB` data transfer, `1M` CDN requests; pauses resources when exhausted |
| **Amazon CloudWatch Logs** | Structured JSON logs, `RetentionInDays: 7` | Free tier: `5 GB` data (ingestion, archive storage, and Logs Insights scanned data), `1,800` min Live Tail/mo, `10` custom/detailed metrics |
| **AWS Systems Manager Parameter Store** | Standard tier `SecureString` keys (`/clear-air/openaq-api-key`, `/clear-air/admin-api-key`) | Standard tier: no additional charge, up to `10,000` parameters/Region, `4 KB` max value size |

> New AWS accounts (updated July 15, 2025) receive up to **`$200` in Free Tier credits** (`$100` at sign-up + up to `$100` earned via Explore AWS activities) with a 6-month Free plan (or until credits are exhausted), alongside always-free monthly allowances.

---

## 5. Verified Data Sources & Regulatory Standards

| Provider | Role | Endpoint & Auth | Cadence, Limits & Licensing |
| :--- | :--- | :--- | :--- |
| **[OpenAQ API v3](https://docs.openaq.org/using-the-api/rate-limits)** | Primary ground-station observations | `https://api.openaq.org/v3` (`X-API-Key` header); `/v3/locations` (`radius` integer `> 0` and `<= 25000` m, default `1000` m), `/v3/locations/{locations_id}/sensors`, and `/v3/locations/{locations_id}/latest` | Free General tier: **`60 / minute`, `2,000 / hour`**; HTTP `429` with `x-ratelimit-used`, `x-ratelimit-reset`, `x-ratelimit-limit`, and `x-ratelimit-remaining` headers. Source attribution required; avoid leaving unnecessary polling running indefinitely. |
| **[Open-Meteo Air Quality API](https://open-meteo.com/en/docs/air-quality-api)** | Hourly practice-window forecasts & gap-fill fallback | `https://air-quality-api.open-meteo.com/v1/air-quality` (hourly `pm10`, `pm2_5`, `nitrogen_dioxide`, `ozone`, `carbon_monoxide`, `sulphur_dioxide`; no key for free tier; pipeline requests `forecast_days=3` and retains up to `49` hourly records) | Backed by **CAMS Global** (`0.4°`, ~`45 km`, 3-hourly, up to 5-day forecast upstream, updated every 12 hrs). Free/Open-Access tier (**non-commercial only**): **`600/min`, `5,000/hr`, `10,000/day`, `300,000/mo`**. Attribution & modification notice required. **Always labeled `model_forecast` / `model_fallback` — never as a ground station.** |
| **data.gov.in — CPCB Real-Time AQI** *(Optional / Stretch)* | Deferred secondary cross-check | `GET https://api.data.gov.in/resource/3b01bcb8-0b14-4abf-b6f2-c1bfd384ba69` (`api-key` query param; sample key caps at `10` records; `limit` max `1000`; no radius query) | Hourly, All India (`PM2.5`, `PM10`, `SO₂`, `NO₂`, `CO`, `O₃` min/max/avg, no composite AQI field). Licensed under [GODL](https://www.data.gov.in/Godl). Not required for MVP. |

### India CPCB National AQI Reference (Strict Scale Separation)

CPCB's National AQI uses six bands capped at `500`, calculated from **24-hour averages** for `PM2.5`, `PM10`, `NO₂`, `SO₂`, `NH₃`, and `Pb` (**8-hour averages** for `CO` and `O₃`), requiring **>= 3 pollutants (including PM2.5 or PM10)** and **>= 16 hours of data**:

| CPCB Band | AQI Range | PM2.5 (24 h, `µg/m³`) | PM10 (24 h, `µg/m³`) |
| :--- | :--- | :--- | :--- |
| **Good** | `0–50` | `0–30` | `0–50` |
| **Satisfactory** | `51–100` | `31–60` | `51–100` |
| **Moderately polluted (Moderate)** | `101–200` | `61–90` | `101–250` |
| **Poor** | `201–300` | `91–120` | `251–350` |
| **Very poor** | `301–400` | `121–250` | `351–430` |
| **Severe** | `401–500` | `> 250` | `> 430` |

> **Why scales are never mixed:** Under the May 2024 US EPA update, US "Good" ends at `9.0 µg/m³` (24-hr PM2.5) versus CPCB's `30 µg/m³` — so a 24-hr PM2.5 of `50 µg/m³` maps to `83 (Satisfactory)` on CPCB versus `137 (Unhealthy for Sensitive Groups)` on US EPA. Clear Air Window leads with raw `µg/m³` + observation timestamp and labels any band readout as an *indicative CPCB band estimate (short-interval reading)*.

---

## 6. Confidence Scoring & Recommendation Engine

> The **Confidence Score (`0–100`)** is an **interpretable heuristic data-quality indicator**, not a calibrated statistical probability and not a health/safety score. Pure-Python implementation in `backend/core/` carries zero `boto3` or HTTP imports.

**Confidence Bands** (distinct from CPCB's "Moderate" air band):
`HIGH (75–100)` · `MEDIUM (50–74)` · `LOW (25–49)` · `INSUFFICIENT (0–24)`

### Scoring Components

| Factor | Max Points | Rule / Formula |
| :--- | :--- | :--- |
| **Proximity (`P`)** | `35` | Piecewise linear on nearest valid station distance `d` (km): `<= 1`: `1.00`; `1–5`: `1.00 -> 0.80`; `5–15`: `0.80 -> 0.35`; `15–25`: `0.35 -> 0.10`; `25–50`: `0.10 -> 0.00`; `> 50`: `0.00` |
| **Freshness (`F`)** | `35` | Piecewise linear on age `dt` (min): `<= 30` (*VERY_FRESH*): `1.00`; `30–60` (*FRESH*): `1.00 -> 0.85`; `60–180` (*AGING*): `0.85 -> 0.40`; `180–360` (*STALE*): `0.40 -> 0.10`; `> 360` (*EXPIRED*): `0.00`; missing or future (`< -5 min`): `0.00` |
| **Completeness (`M`)** | `15` | `PM2.5` `+7.0`, `PM10` `+3.0`, each of `{NO2, SO2, CO, O3}` `+1.25` (cap `15.0`) |
| **Source Reliability (`R`)** | `15` | Reference monitor (`isMonitor=true`) `15.0`; verified stationary non-reference sensor `9.0`; `CAMS_GLOBAL` model forecast fallback `6.0`; unverified metadata `3.0` |
| **Disagreement Penalty (`D_pen`)** | `0` to `-15` | If `>= 2` non-expired stations (`dt <= 180 min`, `d <= 15 km`) have `spread = max - min > 25 µg/m³` and `rel = spread / max(mean, 10) > 0.35`, deduct `min(15, 15 * (rel - 0.35) / 0.65)` |

### Hard-Cap Guardrails (Prevent False Confidence)

- Missing `observedAtUtc` → `F = 0`, cap score at **`20` (`INSUFFICIENT`)**
- Missing both `PM2.5` and `PM10` → cap score at **`25` (`INSUFFICIENT`)**
- Nearest valid observation age `> 360 min` (`EXPIRED`) → `F = 0`, cap score at **`35` (`LOW`)**
- No ground stations within `50 km` → fallback to Open-Meteo `45 km` grid forecast, cap score at **`35` (`LOW`)**

### Separate Weighted PM2.5 Estimate (`µg/m³`)

Computed over valid non-expired stations (`age_min <= 360`, `pm25 != null`), using Earth radius `R = 6371.0088 km` for Haversine distance:

```text
w_i = (1 / (d_i + 0.5)^2) * exp(-age_min_i / 120)
estimated_pm25 = sum(w_i * pm25_i) / sum(w_i)
```

### Analytical Test Vectors

| # | Scenario | `P` | `F` | `M` | `R` | `D_pen` | Final Score (Band) |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| 1 | `0.8 km`, `15 min`, PM2.5+PM10+4 gases, reference | `35.00` | `35.00` | `15.00` | `15.00` | `0.00` | **`100` (`HIGH`)** |
| 2 | `12 km`, `240 min`, PM2.5+PM10, reference | `16.98` | `10.50` | `10.00` | `15.00` | `0.00` | **`52` (`MEDIUM`)** |
| 3 | `18 km`, `300 min`, PM2.5 only, reference | `9.63` | `7.00` | `7.00` | `15.00` | `0.00` | **`39` (`LOW`)** |
| 4 | `1.5 km`, `420 min` (7 hr), PM2.5+PM10, reference | `34.13` | `0.00` | `10.00` | `15.00` | `0.00` | **capped `35` (`LOW`)** |
| 5 | No station `<= 50 km`; Open-Meteo fallback (`45 km` grid, `120 min`, all 6) | `0.00` | `21.88` | `15.00` | `6.00` | `0.00` | **capped `35` (`LOW`)** |
| 6 | Conflicting fresh pair (`1.0 km`, `15 min`, `40` vs `110 µg/m³`, PM2.5+PM10) | `35.00` | `35.00` | `10.00` | `15.00` | `-13.46` | **`82` (`HIGH`, flagged)** |
| 7 | Missing timestamp (`1.0 km`, PM2.5 only, reference) | `35.00` | `0.00` | `7.00` | `15.00` | `0.00` | **capped `20` (`INSUFFICIENT`)** |

### Recommendation Verdicts

- **`MORE_FAVOURABLE`** (*"More favourable based on available evidence"*) — winner has confidence `>= 50`, no active hard cap, and either lower PM2.5 (`delta >= 10 µg/m³` or `>= 15%`) with comparable/higher confidence, or similar PM2.5 (`delta < 10 µg/m³`) with higher confidence (`delta_conf >= 15`).
- **`CAUTION`** (*"Caution: additional verification recommended"*) — confidence `25–49`, lower-PM2.5 ground trails by `>= 20` confidence points (stale-data trap), `|D_pen| > 5`, or indicative CPCB band reaches Poor/Very Poor/Severe (`PM2.5 >= 91 µg/m³`).
- **`INSUFFICIENT`** (*"Insufficient reliable data"*) — confidence `< 25`, missing timestamp, missing both PM2.5 and PM10, or outage with no usable fallback (`winnerGroundId = null`).

---

## 7. DynamoDB Single-Table Design

**Table:** `ClearAirTable` · **Keys:** `PK` (String), `SK` (String) · **Capacity:** Provisioned `5 RCU / 5 WCU` (Standard class) · **TTL attribute:** `ttl` (`Number`, Unix epoch seconds; DynamoDB removes expired items best-effort, typically within 48 hours, so application queries explicitly filter expired timestamps).

| Entity | `PK` | `SK` | Key Attributes | Retention / Dedupe |
| :--- | :--- | :--- | :--- | :--- |
| Cricket Ground | `GROUND#LIST` | `GROUND#{groundId}` | `name`, `city`, `lat`, `lon`, `surface`, `maxRadiusKm`, `active` | Permanent (soft-delete) |
| Monitoring Station | `STATION#{stationId}` | `META` | `provider`, `owner`, `name`, `lat`, `lon`, `isMonitor`, `isMobile`, `timezone`, `sensorMap` | Permanent |
| Ground-Station Link | `GROUND#{groundId}` | `NEARBY#{generation}#{distKm:06.2f}#{stationId}` *(legacy reads also supported)* | `stationId`, `distanceKm`, `isMonitor`, `groundVersion`, `generation`, `lastUpdatedUtc` | `ttl` `+2 days`; refreshed during scheduled ingestion |
| Active Binding Marker | `GROUND#{groundId}` | `BINDINGS#CURRENT` | `groundVersion`, `generation` | `ttl` `+2 days`; flipped only after bindings commit |
| Observation (Immutable) | `STATION#{stationId}` | `OBS#{observedAtUtc}#{provider}` *(append-only supplement `#LATE#{fields}`)* | `pm25`, `pm10`, `no2`, `so2`, `co`, `o3`, `units`, `observedAtUtc`, `ingestedAtUtc`, `anomalyFlags` | `ttl` `+30 days`; `ConditionExpression: attribute_not_exists(SK)` |
| Forecast Slot | `GROUND#{groundId}` | `FCST#{targetHourUtc}` | `pm25`, `pm10`, gases, `modelName` (`CAMS_GLOBAL`), `modelResKm` (`45`), `modelRunUtc`, `groundVersion` | `ttl` `+3 days` |
| Latest Snapshot | `GROUND#{groundId}` | `SNAPSHOT#LATEST` | `estimatedPm25`, `confidenceScore`, `confidenceBand`, `freshnessTier`, `verdict`, `breakdown` | `ttl` `+30 days`; overwritten per run |
| Ingestion Run Log | `SYSTEM#INGEST` | `RUN#{startedAtUtc}#{runId}` | `provider`, `status`, `stationsPolled`, `recordsWritten`, `duplicatesSkipped`, `httpErrors`, `durationMs` | `ttl` `+14 days` |
| Ingestion Lease / Cursor | `SYSTEM#INGEST` | `LOCK#INGESTION` / `CURSOR#GROUND` | `leaseUntil` (`50s` lease, `1d` TTL) / `lastGroundId` | Overwritten per run |
| Provider Metadata | `SYSTEM#SOURCE` | `SRC#{providerId}` | `displayName`, `attributionText`, `termsUrl`, `lastOkUtc`, `lastErrorUtc` | Permanent |

No `Scan` operations are used in user-facing API routes.

---

## 8. REST API Contract (`/v1`)

All errors follow `{ "error": { "code", "message", "requestId" } }`. Full OpenAPI 3.1 contract is exported by FastAPI to `docs/openapi.yaml`.

| Method & Path | Purpose | Params / Auth |
| :--- | :--- | :--- |
| `GET /v1/health` | Liveness, DynamoDB check, `lastIngestUtc`, version | Public |
| `GET /v1/grounds` | List active cricket grounds with latest snapshots | `?city=&includeInactive=false` |
| `POST /v1/grounds` | Create ground (stations bound during scheduled ingestion) | `X-Admin-Key` (constant-time `hmac.compare_digest`) |
| `PUT /v1/grounds/{id}` | Update ground details/coordinates (links refreshed on ingestion) | `X-Admin-Key` |
| `DELETE /v1/grounds/{id}` | Soft-delete ground (`active=false`) | `X-Admin-Key` |
| `GET /v1/grounds/{id}/stations` | Nearby stations, distances, latest readings, freshness tiers | `?radiusKm=25` |
| `GET /v1/grounds/{id}/observations/latest` | Latest observations + fallback tag | `?staleStationIds=&ageOffsetMins=` (stateless sim) |
| `GET /v1/grounds/{id}/observations/history` | Real ingested time-series only (no synthetic backfill) | `?hours=24` (`1–720`) |
| `GET /v1/grounds/{id}/windows` | Hourly forecast series + ranked 2-hour practice slots | `?hours=48&slotLengthHrs=2` |
| `GET /v1/grounds/{id}/confidence` | Full factor breakdown + hard caps | `?staleStationIds=&ageOffsetMins=` |
| `GET /v1/compare` | Core side-by-side ground comparison + fairness verdict | `?groundIds=g1,g2&staleStationIds=&ageOffsetMins=` |
| `GET /v1/recommendations` | Structured verdict, reasons, missing data & CPCB note (`1–4` grounds; single ground returns `CAUTION` or `INSUFFICIENT`) | `?groundIds=g1,g2&windowStartUtc=&durationHrs=2` |
| `GET /v1/admin/ingestion-status` | Provider health, duplicate counts, recent runs, errors | `X-Admin-Key`; `?limit=20` |

### Example `/v1/compare` Ground Entry (Illustrative Schema Shape)

```json
{
  "groundId": "example-ground-a",
  "estimatedPm25": 48.2,
  "units": "ug/m3",
  "confidenceScore": 84,
  "confidenceBand": "HIGH",
  "sourceType": "ground_station",
  "observedAtUtc": "2026-12-17T06:00:00Z",
  "lastReportedAgo": "14 mins ago",
  "reason": "Nearest reference monitor is 1.1 km away and reported 14 minutes ago.",
  "contributors": [
    {
      "stationId": "EXAMPLE_STATION_ID",
      "distanceKm": 1.1,
      "ageMins": 14,
      "pm25": 47.0,
      "weightShare": 0.91,
      "status": "VERY_FRESH"
    }
  ]
}
```

---

## 9. Repository Structure

```text
clear-air-window/
  AGENTS.md                 # Persistent engineering standards & security rules
  .gitignore
  .samignore                # Packaging exclusions for AWS SAM
  .env.example              # Placeholder env vars (never real secrets)
  pyproject.toml            # pytest pythonpath configuration
  README.md
  docs/
    data-sources.md         # Verified providers, limits & Day-1 observations
    openapi.yaml            # Auto-exported from FastAPI (OpenAPI 3.1.0)
    testing-report.md       # Offline & edge-case test results
    demo-script.md          # 2:35–2:45 script with AWS Console checkpoints
    ai-tools-used.md        # AI coding tools disclosure for Winter Hacks
    # Planned / optional: srs.md, architecture.md, dynamodb-design.md, PROJECT_PLAN.md, PROJECT_REPORT.md
  backend/
    requirements.txt
    requirements-dev.txt
    core/                   # Pure Python — zero boto3 or HTTP imports
      config.py
      models.py
      distance.py
      freshness.py
      cpcb_bands.py
      confidence.py
      recommendations.py
      windows.py
    adapters/
      openaq_client.py
      open_meteo_client.py
      dynamodb_repo.py      # Single-table DynamoDB repository
    api/
      schemas.py            # Strict Pydantic v2 contracts
      main.py               # FastAPI routes, CORS, error envelope
      deps.py               # DI, SSM loader, X-Admin-Key guard & InMemoryGroundStore
      handler.py            # Mangum Lambda entrypoint
    ingestor/
      pipeline.py           # Poll -> validate -> normalize -> cache sensorMap
      handler.py            # EventBridge Scheduler entrypoint
      seed_grounds.py       # Seeds real Chennai & Delhi-NCR cricket grounds
    scripts/
      export_openapi.py
      smoke_openaq.py
  tests/
    core_builders.py
    ingestor_fakes.py
    test_distance.py
    test_freshness.py
    test_confidence.py
    test_recommendations.py
    test_ingestor_edge_cases.py
    test_api_contract.py
    test_edge_cases.py
  frontend/
    .env.example            # VITE_API_BASE_URL=http://127.0.0.1:8000
    amplify.jsonc           # Amplify Gen 3 deploy config & spa_fallback setting
    public/_redirects       # Classic CDN fallback hint (ignored on Amplify Gen 3)
    scripts/copy-spa-routes.mjs # Post-build script generating 14 static route HTMLs + 404.html
    src/
      types/api.ts
      lib/api.ts
      lib/format.ts
      hooks/
      components/
      pages/
  infra/
    IMPLEMENTATION_PLAN.md  # Gated deployment status & milestones
    template.yaml           # AWS SAM template (ap-southeast-2)
    samconfig.toml.example
  .github/
    workflows/
      ci.yml                # ruff + pytest + OpenAPI check + SAM lint/build + frontend build
```

---

## 10. Local Development Setup (Windows Command Prompt & PowerShell)

### Prerequisites
- Git, **Python 3.12+** (always invoke via `py -3.12` or inside `.venv` on Windows 11), **Node.js 20+**
- Optional (for AWS deployment): **AWS CLI v2**, **AWS SAM CLI**
- Free **OpenAQ API key** (see [OpenAQ Docs](https://docs.openaq.org/using-the-api/rate-limits))

### 1. Clone & Configure Environment

**Command Prompt (`cmd.exe`):**

```bat
git clone https://github.com/vangimallaroopeswarasaireddy/clear-air-window.git
cd clear-air-window
copy .env.example .env
```

**PowerShell:**

```powershell
git clone https://github.com/vangimallaroopeswarasaireddy/clear-air-window.git
cd clear-air-window
Copy-Item .env.example .env
```

Set your local secrets inside `.env` (already ignored by `.gitignore`):

```text
OPENAQ_API_KEY=your_openaq_api_key
ADMIN_API_KEY=your_local_admin_secret
ALLOWED_ORIGINS=http://localhost:5173
```

### 2. Backend Setup, Tests & Local API

**Command Prompt (`cmd.exe`):**

```bat
py -3.12 -m venv .venv
.venv\Scripts\activate.bat
python -m pip install -r backend\requirements.txt -r backend\requirements-dev.txt

:: Lint & run unit / edge-case / API contract tests
python -m ruff check backend tests
python -m pytest -v

:: Smoke-test live OpenAQ v3 + Open-Meteo (set OPENAQ_API_KEY in shell env)
python -m backend.scripts.smoke_openaq

:: Verify / export OpenAPI 3.1 contract
python backend\scripts\export_openapi.py --check

:: Start local API (http://127.0.0.1:8000/docs)
uvicorn backend.api.main:app --reload
```

**PowerShell:**

```powershell
py -3.12 -m venv .venv
.\.venv\Scripts\Activate.ps1
python -m pip install -r backend/requirements.txt -r backend/requirements-dev.txt
python -m ruff check backend tests
python -m pytest -v
uvicorn backend.api.main:app --reload
```

### 3. Frontend Setup

**Command Prompt (`cmd.exe`):**

```bat
cd frontend
copy .env.example .env.local
:: Set VITE_API_BASE_URL=http://127.0.0.1:8000
npm install
npm run typecheck
npm run lint
npm run build
npm run dev
```

**PowerShell:**

```powershell
cd frontend
Copy-Item .env.example .env.local
# Set VITE_API_BASE_URL=http://127.0.0.1:8000
npm install
npm run typecheck
npm run lint
npm run build
npm run dev
```

---

## 11. AWS Deployment & Teardown

> **Before deploying:** Enable MFA on the AWS root user, use an IAM user (not root access keys), run `aws configure` with default region `ap-southeast-2`, and create a Free Tier / Zero Spend budget alert in **Billing and Cost Management → Budgets**.

### 1. Store Secrets in SSM Parameter Store (Standard Tier)

```powershell
aws ssm put-parameter `
  --name "/clear-air/openaq-api-key" `
  --type "SecureString" `
  --value "YOUR_OPENAQ_API_KEY" `
  --region ap-southeast-2

aws ssm put-parameter `
  --name "/clear-air/admin-api-key" `
  --type "SecureString" `
  --value "YOUR_LONG_RANDOM_ADMIN_SECRET" `
  --region ap-southeast-2
```

> **Note:** CloudFormation does not support `{{resolve:ssm-secure:...}}` inside Lambda `Environment.Variables`. `infra/template.yaml` passes parameter **names** as plain env vars, and each Lambda fetches the decrypted value once at cold start via `boto3` SSM `get_parameter(WithDecryption=True)` with least-privilege `ssm:GetParameter`.

### 2. Validate, Build & Deploy with AWS SAM

```bat
sam validate --lint -t infra\template.yaml --region ap-southeast-2
sam build -t infra\template.yaml
sam deploy --guided --region ap-southeast-2
```

Record the output API Gateway URL, then:
1. Preview and seed real cricket grounds across Chennai & Delhi-NCR (`set DYNAMODB_TABLE=ClearAirTable`, dry-run `.venv\Scripts\python.exe -m backend.ingestor.seed_grounds`, then `--apply`; if authenticating `boto3` via `aws login`, install `botocore[crt]` or export temporary credentials via `aws configure export-credentials`).
2. Manually invoke `IngestorFunction` from the AWS Lambda Console or CLI (`> 70s` apart due to the `LOCK#INGESTION` lease) to populate `ClearAirTable`.
3. Confirm `ScheduleV2` (EventBridge Scheduler) is enabled so real observations accumulate automatically.

### 3. Deploy Frontend on AWS Amplify Hosting (Gen 3)

1. Connect the GitHub repository in **AWS Amplify Hosting** targeting `frontend/` as the app root (`RootDirectory: frontend`).
2. Set environment variable `VITE_API_BASE_URL` to your deployed API Gateway base URL (`HttpApiUrl` output, without trailing `/v1`).
3. Keep `npm run build` (`vite build && node scripts/copy-spa-routes.mjs`) so all `14` non-root routes plus `404.html` are emitted as static entry points; note Console-configured Amplify Gen 3 (`*.amplify.app`) monorepo builds ignore `frontend/amplify.jsonc` `spa_fallback` for arbitrary unmapped paths such as `/does-not-exist`.
4. Update API Gateway CORS (`AllowedOrigins`) to the exact `https://<app-domain>.amplify.app` origin and deploy `infra/template.yaml` only after explicit Release Lead approval.

### 4. Post-Judging Teardown (Avoid Ongoing Resource Clutter)

```powershell
sam delete --region ap-southeast-2
```

Remove the Amplify app and SSM parameters manually from the AWS Console once judging ends.

---

## 12. Testing & 12 Edge-Case Matrix

Run locally via `.venv\Scripts\python.exe -m pytest -v` (backend) and `npm test` inside `frontend/` (frontend). Full observed outputs belong in `docs/testing-report.md` (**`134` backend tests passed** offline: `102` core/edge-case + `10` ingestor outage/duplicate + `9` API contract + `13` audit regression tests; plus **`7` frontend regression tests passed**).

| # | Edge Case | Expected Behavior | Status |
| :--- | :--- | :--- | :--- |
| 1 | Fresh nearby station (`0.8 km`, `15 min`, complete) | `100` (`HIGH`), `sourceType="ground_station"` | Pass (offline unit & edge-case tests) |
| 2 | Fresh distant station (`18 km`, `15 min`) | `P=9.63`, `F=35.00`, distance disclosed | Pass (offline unit & edge-case tests) |
| 3 | Old nearby station (`1.5 km`, `420 min`) | `F=0.00`, hard-capped `35` (`LOW`) | Pass (offline unit & edge-case tests) |
| 4 | Old distant station (`18 km`, `300 min`) | `39` (`LOW`), cannot silently beat fresh high-confidence ground | Pass (offline unit & edge-case tests) |
| 5 | Missing PM2.5 (PM10 only / both missing) | Reduced completeness; both missing capped `25` (`INSUFFICIENT`) | Pass (offline unit & edge-case tests) |
| 6 | Missing `observedAtUtc` | `F=0.00`, capped `20` (`INSUFFICIENT`) | Pass (offline unit & edge-case tests) |
| 7 | External API `5xx` / `429` / outage | Run logged `partial\|failed`; prior reading served with aging timestamp | Pass (offline fake-table unit tests; outage fault-injection not triggered on live AWS) |
| 8 | Duplicate scheduled observations | `attribute_not_exists(SK)` skips duplicate; `duplicatesSkipped` incremented | Pass (offline fake-table unit tests; scheduled OpenAQ/Open-Meteo runs verified in `ap-southeast-2`) |
| 9 | Invalid coordinates (`lat=99`, `NaN`) | HTTP `422` validation error; zero DynamoDB writes | Pass (core + API contract tests) |
| 10 | No station within `50 km` | Open-Meteo `45 km` grid fallback, capped `35` (`LOW`) | Pass (offline unit & edge-case tests) |
| 11 | Conflicting fresh pair (`40` vs `110 µg/m³`) | `D_pen = -13.46`, disagreement flag visible | Pass (offline unit & edge-case tests) |
| 12 | Different update frequencies (`15 min` vs `3 hr`) | Fresher station dominates weighted PM2.5; absolute age drives confidence | Pass (offline unit & edge-case tests) |

---

## 13. Security, Privacy & Cost Guardrails

- **No secrets in Git or frontend bundles** — `.env`, `samconfig.toml`, and build outputs stay ignored; backend keys live in SSM `SecureString` parameters.
- **Least-privilege IAM** — `IngestorFunction` writes observations/forecasts/runs and reads the OpenAQ parameter; `ApiFunction` reads observations/forecasts and restricts mutations to `GROUND#*` via `dynamodb:LeadingKeys`.
- **Boundary validation & rate limits** — Pydantic v2 rejects invalid/non-finite coordinates; CORS is restricted to the Amplify origin + `localhost:5173`; HTTP API stage throttling caps burst traffic; `X-Admin-Key` uses `hmac.compare_digest`.
- **Observability** — CloudWatch Logs retention capped at `7` days; structured logs exclude keys and raw credentials.
- **Cost controls** — DynamoDB stays at `5 RCU / 5 WCU` provisioned (inside `25/25` free tier), with no NAT Gateways, EC2, RDS, or API Gateway caching.

---

## 14. Team Ownership & Workflow

All four members work on dedicated branches merged into `main` via Pull Request by **Roopeswara (Release Lead)** so repository history spans Dec 17–20 cleanly:

| Member | Name | Role | Branch | Owned Paths |
| :--- | :--- | :--- | :--- | :--- |
| **Member 1** | **Phani** | Frontend Engineering & UI/UX | `feat/ui` | `frontend/` |
| **Member 2** | **Roopeswara** | AWS Cloud, Backend API & Release Lead | `feat/aws` | `backend/api/`, `infra/`, `.github/workflows/`, `docs/openapi.yaml` |
| **Member 3** | **Hasini** | Data Engineering & External Adapters | `feat/data` | `backend/adapters/`, `backend/ingestor/`, `backend/scripts/`, `docs/data-sources.md` |
| **Member 4** | **Sahithi** | Algorithms, QA & Demo Production | `feat/algo-qa` | `backend/core/`, `tests/`, `docs/testing-report.md`, `docs/demo-script.md`, `docs/ai-tools-used.md` |

---

## 15. Demo Video Plan & Submission Checklist

Target duration: **`2:35–2:45` (strictly under 3:00)**. Judges score strictly what is submitted — naming AWS only in text does not count.

1. **`0:00–0:25`** — The stale-vs-fresh ground comparison dilemma.
2. **`0:25–1:15`** — Live Amplify dashboard, ground comparison, and interactive map.
3. **`1:15–1:50`** — Toggle *Simulate Stale (+4 hrs) / Offline* to prove live confidence downgrade.
4. **`1:50–2:25`** — **AWS Console proof:** EventBridge Scheduler, Lambda/CloudWatch Logs, live DynamoDB items, and Amplify Hosting app.
5. **`2:25–2:45`** — Architecture diagram, 12-case test suite, live URL & GitHub repo.

**Pre-Submission Checklist (by Sunday, Dec 20, 2026 — midnight IST):**
- [ ] All 4 teammates registered on WeMakeDevs and verified university enrollment on AWS Builder Center
- [ ] Public GitHub repo with commit history spanning Dec 17–20 (no secrets committed)
- [x] Live AWS Amplify URL (`https://clear-air-window-axt9ih.amplify.app/dashboard`) loads declared routes cleanly with zero console errors *(known Gen 3 caveat: arbitrary unknown URLs return Amplify CDN `404`)*
- [ ] Public or unlisted YouTube demo video `< 3:00` plays in a signed-out browser and visibly shows AWS running
- [ ] Writeup complete and **all AI coding tools confirmed** for every team member (`docs/ai-tools-used.md`)
- [ ] Remaining pending demo/submission links replaced with verified URLs before final submission

---

## 16. Known Limitations, Roadmap & AI Tools Used

- **Known Limitations:** OpenAQ station coverage varies across Indian towns; Open-Meteo's ~`45 km` CAMS global grid smooths hyper-local spikes; confidence weights are transparent heuristics rather than statistically calibrated probabilities; short-interval sensor values are not official 24-hour CPCB averages.
- **Future Enhancements:** Amazon Cognito role-based admin auth, optional `data.gov.in` secondary adapter, Amazon S3 raw payload archiving, Amazon SNS stale-network email alerts, wind/rain context, and empirical calibration against co-located reference monitors.
- **AI Tools Used** *(mandatory Winter Hacks disclosure — see `docs/ai-tools-used.md`; keep in sync before final submission)*:
  - **Sahithi:** Claude (`Claude Code`) — README/plan review, `backend/core/` scoring engine, unit tests, and drafts of testing report, demo script, and AI tools disclosure.
  - **Hasini:** ChatGPT (`OpenAI`) — requirements review, OpenAQ/Open-Meteo adapters, DynamoDB repository, normalization & ingestion pipeline, debugging/offline tests, and data-source docs.
  - **Roopeswara:** Google Antigravity and Gemini — FastAPI `/v1` API, AWS SAM `ap-southeast-2` infrastructure, CI/CD, OpenAPI export, debugging, release-readiness audits, and documentation.
  - **Phani:** Google Antigravity (`Gemini / Claude`) — React, TypeScript, Vite & Tailwind UI implementation and redesign.

---

## 17. Attribution & References

- **Air-Quality Ground Observations:** Provided via [OpenAQ](https://docs.openaq.org/using-the-api/rate-limits) (upstream station owners attributed per station record).
- **Air-Quality Model Forecasts:** [Open-Meteo Air Quality API](https://open-meteo.com/en/docs/air-quality-api) ([pricing & attribution terms](https://open-meteo.com/en/pricing)) — CAMS Global atmospheric composition forecasts, non-commercial Open-Access tier.
- **Map Tiles:** OpenStreetMap contributors via Leaflet (ensure tile attribution stays visible in the UI).
- **Regulatory Reference:** Central Pollution Control Board (CPCB), India — National Air Quality Index framework.
- **Hackathon Rules:** [WeMakeDevs Winter Hacks Rules](https://www.wemakedevs.org/aws/winter/rules).
- **License:** [MIT License](LICENSE) for Clear Air Window source code (third-party data sources, fonts, icons, and map tiles remain governed by their respective OpenAQ, Open-Meteo non-commercial Open-Access, SIL OFL, ISC, and OpenStreetMap ODbL terms).
