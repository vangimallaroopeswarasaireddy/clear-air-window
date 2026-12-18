# Clear Air Window — Frontend Implementation Plan

> **Owner:** Member 1 — Phani (`feat/ui`, owns `frontend/` only)
> **Status:** Awaiting approval before Phase 1 implementation begins
> **Reference Contracts Inspected:** `README.md`, `AGENTS.md`, `docs/openapi.yaml`, `backend/api/main.py`, `backend/api/schemas.py`, `backend/core/config.py`, `backend/core/cpcb_bands.py`, `.github/workflows/ci.yml` (inspected read-only from `origin/main`)

---

## 1. Repository Audit & Pre-Implementation Findings

Before writing any code, the repository was inspected and the following important items were found:

1. **Git Branch State (`feat/ui` is behind `origin/main`):**
   - Active branch is `feat/ui` at commit `01c09d0` (`Update README.md`), while `origin/main` is at commit `947377f` (which includes `AGENTS.md`, the complete `README.md`, `docs/openapi.yaml`, `backend/`, `infra/`, `tests/`, `.gitignore`, and `.github/workflows/ci.yml`).
   - In the current working tree on `feat/ui`, `README.md` is unstaged as `deleted`, so `README.md`, `AGENTS.md`, and `docs/openapi.yaml` are not currently present locally on disk.
   - `frontend/` did not exist yet (created now to store this plan).
   - **Action needed (with your approval before Phase 1):** Restore `README.md` and merge `origin/main` into `feat/ui` so your branch stays up to date with teammates' OpenAPI spec, `.gitignore`, CI workflow, and local FastAPI server.
2. **Local Runtime Environment:**
   - Node.js `v22.14.0` and npm `10.9.2` are installed (matching Node 22 in GitHub Actions CI).
   - PowerShell execution policy currently blocks `npm.ps1`, so all user-facing commands will be given for **Windows Command Prompt (`cmd.exe`)**, where `npm` runs cleanly without execution policy errors.
3. **API Contract Alignment (`docs/openapi.yaml` vs prompt summary):**
   - The backend exposes `GET /v1/grounds` to list grounds (with latest snapshots) and `POST /v1/grounds`, `PUT /v1/grounds/{ground_id}`, `DELETE /v1/grounds/{ground_id}` for admin CRUD. There is **no** `GET /v1/grounds/{ground_id}` endpoint in `backend/api/main.py` or `docs/openapi.yaml`; single-ground metadata comes from `GET /v1/grounds`, while ground-specific details use `/stations`, `/observations/latest`, `/observations/history`, `/windows`, `/confidence`, and `/recommendations`.
   - Confidence has **4 bands** (`HIGH`, `MEDIUM`, `LOW`, `INSUFFICIENT`), freshness has **5 tiers** (`VERY_FRESH`, `FRESH`, `AGING`, `STALE`, `EXPIRED`), source types are (`ground_station`, `model_forecast`, `model_fallback`, `unavailable`), and verdicts are (`MORE_FAVOURABLE`, `CAUTION`, `INSUFFICIENT`).
4. **CI Alignment (`.github/workflows/ci.yml`):**
   - GitHub Actions automatically detects `frontend/package.json` and runs:
     - `npm ci` (requires committing `frontend/package-lock.json`)
     - `npx tsc --noEmit`
     - `npm run build`
   - We will also add `npm run typecheck` and `npm run lint` scripts matching `README.md`.

---

## 2. Project Architecture

The frontend is a **Single-Page Application (SPA)** built with **React 19 + TypeScript (`strict: true`) + Vite**, ready for local development (`http://localhost:5173`) and **AWS Amplify Hosting**.

```text
Browser (Desktop 1440px / Tablet 768px / Mobile 390px)
  │
  ▼
React Router SPA (App.tsx + AppShell Layout)
  ├── Pages (8 routes: Landing, Dashboard, Compare, Map, Analytics, Recommendations, Methodology, Admin)
  ├── Custom Data Hooks (useApiQuery, useGrounds, useComparison, useAdminKey)
  ├── Reusable UI & Domain Components (Badges, Cards, Charts, Maps, Simulation Controls)
  └── Typed API Client (src/lib/api.ts + src/types/api.ts)
        │  Fetch API + VITE_API_BASE_URL + X-Request-Id + optional X-Admin-Key
        ▼
FastAPI Backend (/v1/*)  ── Local Uvicorn (127.0.0.1:8000) or AWS API Gateway HTTP API
```

### Core Architectural & Domain Integrity Rules
- **Strict 2-Axis Separation:** Air quality (`µg/m³` + indicative India CPCB band) and Data Confidence (`0–100` + `HIGH / MEDIUM / LOW / INSUFFICIENT` badge) are always rendered in visually distinct components and color palettes.
- **No Fabricated Data:** Zero hardcoded fake readings, fake stations, fake coordinates, or synthetic historical charts. Every displayed value comes strictly from the backend API. If the backend is unavailable or returns empty data, the UI renders an honest empty/offline state with actionable guidance.
- **Timestamp Honesty:** `observedAtUtc` (source sensor measurement time) and `ingestedAtUtc` (platform retrieval time) are always formatted and labelled separately.
- **Source & Scale Honesty:**
  - Open-Meteo CAMS forecasts (`~45 km` grid) are always badged as `Model Forecast` / `Model Fallback`, never as ground stations.
  - CPCB categories on short-interval readings are always labelled **Indicative CPCB Band Estimate** and never mixed with US EPA AQI.
  - Recommendation wording uses backend evidence-framed verdicts only — never claims a ground or slot is "medically safe" or "healthy".
- **Stateless Simulation Transparency:** Whenever `staleStationIds` or `ageOffsetMins > 0` is active on `/compare` or `/recommendations`, a prominent amber banner (`SIMULATION ACTIVE — STORED DATA UNCHANGED`) appears across the view with a one-click Reset button.
- **Security:** `X-Admin-Key` is kept only in React state (and optionally `sessionStorage` if the admin checks "Keep key for this browser tab session"), never hardcoded, never stored in `localStorage`, and cleared on sign-out.

### Planned Dependencies (Minimal & Focused)
- **Runtime:** `react`, `react-dom`, `react-router-dom`, `lucide-react`, `recharts`, `leaflet`, `react-leaflet`
- **Dev / Build / Quality:** `typescript`, `vite`, `@vitejs/plugin-react`, `tailwindcss`, `@tailwindcss/vite` (or Tailwind v3 + PostCSS/Autoprefixer — using Tailwind v4 `@tailwindcss/vite` keeps config minimal and clean), `@types/react`, `@types/react-dom`, `@types/leaflet`, `eslint`, `@eslint/js`, `typescript-eslint`, `eslint-plugin-react-hooks`, `eslint-plugin-react-refresh`, `globals`

---

## 3. Folder Structure

All work stays strictly inside `frontend/`:

```text
frontend/
├── public/
│   └── favicon.svg
├── src/
│   ├── assets/
│   │   └── logo.svg
│   ├── components/
│   │   ├── common/
│   │   │   ├── ConfidenceBadge.tsx        # HIGH / MEDIUM / LOW / INSUFFICIENT (distinct from AQI)
│   │   │   ├── CpcbBandBadge.tsx          # Indicative India CPCB band + tooltip/disclaimer
│   │   │   ├── FreshnessBadge.tsx         # VERY_FRESH / FRESH / AGING / STALE / EXPIRED
│   │   │   ├── SourceTypeBadge.tsx        # Ground Station vs Model Forecast / Fallback
│   │   │   ├── VerdictBadge.tsx           # MORE_FAVOURABLE / CAUTION / INSUFFICIENT
│   │   │   ├── SimulationBanner.tsx       # "SIMULATION ACTIVE — STORED DATA UNCHANGED"
│   │   │   ├── StateCard.tsx              # Loading skeleton, empty state, API error card with retry
│   │   │   └── PageHeader.tsx             # Consistent page title, subtitle, and actions
│   │   ├── layout/
│   │   │   ├── AppShell.tsx               # Shared wrapper (Navbar + main + Footer)
│   │   │   ├── Navbar.tsx                 # Responsive header + mobile drawer menu
│   │   │   └── Footer.tsx                 # OpenAQ, Open-Meteo, OpenStreetMap, CPCB attributions
│   │   ├── dashboard/
│   │   │   ├── OverviewStats.tsx          # Summary KPI row (grounds monitored, high-conf count, etc.)
│   │   │   ├── GroundCard.tsx             # PM2.5, obs age, station distance, badges, best 2h slot
│   │   │   └── GroundFilters.tsx          # City filter & refresh control
│   │   ├── comparison/
│   │   │   ├── GroundSelector.tsx         # Pick 2–4 active grounds
│   │   │   ├── ComparisonColumn.tsx       # Side-by-side ground card with disclosures & contributors
│   │   │   ├── FactorBreakdownBars.tsx    # P (35), F (35), M (15), R (15), D_pen (-15..0) + activeCaps
│   │   │   └── SimulationControls.tsx     # "+4 hrs stale" toggle, ageOffsetMins slider, offline station toggles
│   │   ├── maps/
│   │   │   ├── CampusAirMap.tsx           # Leaflet map with grounds, stations, km connectors, popups
│   │   │   └── MapLegend.tsx              # Clear visual legend for markers, lines, and freshness
│   │   ├── charts/
│   │   │   ├── HistoryTrendChart.tsx      # Recharts line chart for real ingested observation history
│   │   │   ├── ForecastWindowChart.tsx    # Recharts area/bar chart for CAMS hourly forecast + 2h slots
│   │   │   └── GroundComparisonChart.tsx  # Recharts grouped bar chart comparing grounds (PM2.5 vs Confidence)
│   │   ├── recommendation/
│   │   │   ├── VerdictSummaryCard.tsx     # Winner ground, verdict, rationale, time window
│   │   │   ├── StationWeightsTable.tsx    # Contributor weights, distances, timestamps, freshness
│   │   │   └── AuditTrailPanel.tsx        # Disclosures, active hard caps, CPCB methodology note
│   │   └── admin/
│   │       ├── AdminAuthBar.tsx           # X-Admin-Key entry (React state / optional sessionStorage)
│   │       ├── SystemHealthPanel.tsx      # /v1/health + provider health summary
│   │       ├── IngestionRunsTable.tsx     # /v1/admin/ingestion-status run log table
│   │       └── GroundCrudPanel.tsx        # Create / Update / Soft-delete grounds via /v1/grounds
│   ├── pages/
│   │   ├── LandingPage.tsx                # Route: /
│   │   ├── DashboardPage.tsx              # Route: /dashboard
│   │   ├── ComparisonPage.tsx             # Route: /compare
│   │   ├── MapPage.tsx                    # Route: /map
│   │   ├── AnalyticsPage.tsx              # Route: /analytics
│   │   ├── RecommendationPage.tsx         # Route: /recommendations
│   │   ├── MethodologyPage.tsx            # Route: /methodology
│   │   └── AdminPage.tsx                  # Route: /admin
│   ├── hooks/
│   │   ├── useApiResource.ts              # AbortController-safe async fetch state (loading/error/data/refetch)
│   │   ├── useGrounds.ts                  # Fetches /v1/grounds with optional city/includeInactive
│   │   └── useAdminSession.ts             # Manages X-Admin-Key safely in state / sessionStorage
│   ├── lib/
│   │   ├── api.ts                         # Typed Fetch wrapper + all /v1 endpoint functions
│   │   └── format.ts                      # UTC/IST timestamp formatting, age labels, PM2.5/km formatters
│   ├── types/
│   │   └── api.ts                         # Exact TypeScript interfaces matching docs/openapi.yaml
│   ├── App.tsx                            # Route definitions & 404 fallback
│   ├── main.tsx                           # Entry point + Leaflet CSS import
│   └── index.css                          # Tailwind CSS imports & theme tokens
├── .env.example                           # VITE_API_BASE_URL=http://127.0.0.1:8000
├── .gitignore                             # Local ignore guardrails (dist, node_modules, .env.local)
├── eslint.config.js                       # Flat ESLint config for TypeScript + React Hooks
├── index.html                             # Page title, meta viewport, font links
├── package.json                           # Scripts: dev, build, preview, typecheck, lint
├── tsconfig.json                          # strict: true, noUnusedLocals, noUnusedParameters
├── vite.config.ts                         # React + Tailwind plugins
├── implementation-plan.md                 # This plan
└── walkthrough.md                         # Updated after every completed implementation phase
```

---

## 4. Pages & Components Specification

| Route | Page | Key Features & API Calls |
| :--- | :--- | :--- |
| `/` | **LandingPage** | Clear Air Window branding, clean navbar, hero ("Choose the Right Window for Outdoor Activities"), primary CTA ("Explore Dashboard"), secondary CTA ("Learn How It Works"), 4 feature cards (Decoupled Confidence, Stale-vs-Fresh Trap, Ranked Practice Windows, Transparent Sources), 3-step How It Works flow, Data Transparency panel, attribution footer. |
| `/dashboard` | **DashboardPage** | Calls `GET /v1/grounds` + `GET /v1/grounds/{id}/windows` (for best 2-hr forecast slot per ground). Displays overview KPIs, city filter, and responsive ground cards showing raw PM2.5 (`µg/m³`), `observedAtUtc` + age + `ingestedAtUtc`, nearest station distance (`km`), Confidence Badge (`HIGH/MEDIUM/LOW/INSUFFICIENT`), Indicative CPCB Band, best 2-hour CAMS forecast slot (clearly tagged `Model Forecast`), and recommendation summary with deep links to Compare, Map, and Recommendation Detail. |
| `/compare` | **ComparisonPage** *(Hero Screen)* | Multi-select `2–4` active grounds (synced with URL `?groundIds=...`). Calls `GET /v1/compare`. Renders verdict banner, side-by-side comparison columns, factor breakdown bars (`Proximity /35`, `Freshness /35`, `Completeness /15`, `Reliability /15`, `Disagreement Penalty -15..0`, plus active hard-cap chips), and **Stateless Simulation Controls** (*Simulate Stale +4 hrs* quick toggle, `ageOffsetMins` selector, per-station *Simulate Offline* checkboxes) with `SIMULATION ACTIVE — STORED DATA UNCHANGED` badge. |
| `/map` | **MapPage** | Uses **Leaflet + React-Leaflet** with OpenStreetMap tiles (attribution always visible). Calls `GET /v1/grounds` and `GET /v1/grounds/{id}/stations`. Plots verified ground coordinates and station coordinates only (shows honest empty state if no grounds/stations returned), draws distance polylines (`km`) between each selected ground and its nearby stations, includes zoom controls, legend, ground filter, and rich popups with PM2.5, distance, freshness tier, and timestamps. |
| `/analytics` | **AnalyticsPage** | Uses **Recharts**. Ground selector + time window filter (`6h / 24h / 72h / 168h` for history, `24h / 48h` for forecasts). Calls `GET /v1/grounds/{id}/observations/history`, `GET /v1/grounds/{id}/windows`, and `GET /v1/grounds`. Renders: (1) Real ingested PM2.5 history trend (`hasRealHistory === false` shows an honest empty state — never fake data), (2) CAMS hourly forecast chart clearly marked `Model Forecast (~45 km grid)` with highlighted top 2-hour practice slots, and (3) Ground-wise PM2.5 & Confidence comparison bar chart. |
| `/recommendations` | **RecommendationPage** | Accepts `?groundIds=...` (1–4 grounds) + optional `windowStartUtc` & `durationHrs` (`1–6h`) + simulation params. Calls `GET /v1/recommendations`, `GET /v1/grounds/{id}/confidence`, and `GET /v1/grounds/{id}/windows`. Displays selected ground(s), recommended practice window, decoupled air-quality & confidence breakdown, observation freshness (`observedAtUtc` vs `ingestedAtUtc`), contributor station weight table, plain-language explanation, missing-data disclosures, active hard caps, and CPCB methodology note (full audit trail). |
| `/methodology` | **MethodologyPage** | Static reference page (no fake data) explaining OpenAQ v3 ground stations vs Open-Meteo CAMS `~45 km` forecasts, raw `µg/m³` primacy, India CPCB 6-band table (with short-interval indicative warning and US EPA scale difference), piecewise confidence formulas (`P / F / M / R / D_pen`), the 4 hard-cap guardrails, analytical test vectors, recommendation verdict rules, and platform limitations. |
| `/admin` | **AdminPage** | Public `GET /v1/health` status card at top (API liveness, region `ap-southeast-2`, storage backend, DynamoDB reachability, `lastIngestUtc`). Below that, `X-Admin-Key` session form unlocking: (1) Ingestion Status (`GET /v1/admin/ingestion-status`) showing provider health (`lastOkUtc`, `lastErrorUtc`), recent runs table (`status`, `stationsPolled`, `recordsWritten`, `duplicatesSkipped`, `httpErrors`, `durationMs`, `errorSummary`), and (2) Ground Management CRUD (`POST /v1/grounds`, `PUT /v1/grounds/{id}`, `DELETE /v1/grounds/{id}`) with client-side coordinate validation matching Pydantic constraints. |

---

## 5. Design System

Clean, minimal environmental-technology SaaS visual language suitable for a hackathon demonstration:

- **Color Palette (Semantic & Distinct):**
  - **Surfaces:** White (`#FFFFFF`), Soft Slate background (`#F8FAFC`), Subtle Borders (`#E2E8F0`).
  - **Primary Brand:** Deep Environmental Teal / Emerald (`#0F766E` / `#059669`) and Crisp Sky Blue (`#0284C7`) for interactive controls and navigation highlights.
  - **Typography:** Slate 900 (`#0F172A`) headings, Slate 700 (`#334155`) body, Slate 500 (`#64748B`) captions; tabular numerals (`tabular-nums`) for all PM2.5 readings, distances, scores, and timestamps.
  - **Confidence Badges (Evidence Axis — Distinct Blue/Indigo/Slate/Amber-Outline Pill Style with Shield/Signal Icons):**
    - `HIGH (75–100)`: Emerald-tinted pill (`bg-emerald-50 text-emerald-800 border-emerald-200`) with solid shield-check icon
    - `MEDIUM (50–74)`: Sky-blue pill (`bg-sky-50 text-sky-800 border-sky-200`) with info/signal icon
    - `LOW (25–49)`: Amber pill (`bg-amber-50 text-amber-900 border-amber-200`) with alert-triangle icon
    - `INSUFFICIENT (0–24)`: Slate/Rose neutral warning pill (`bg-slate-100 text-slate-700 border-slate-300`) with help/slash icon
  - **Indicative CPCB Air-Quality Badges (Pollution Axis — Clearly Labelled "Indicative CPCB"):**
    - Displayed in a separate visual block alongside raw `µg/m³` value with an explicit small label `Indicative CPCB` so users never confuse air quality with confidence.
  - **Simulation Banner:** High-visibility amber stripe (`bg-amber-50 border-amber-300 text-amber-950`) reading `SIMULATION ACTIVE — STORED DATA UNCHANGED`.
- **Visual Restraint:** Rounded cards (`rounded-xl`), subtle elevation (`shadow-xs` / `border`), generous whitespace, concise section headings, no flashy animations or heavy gradients.

---

## 6. API Integration Strategy

1. **Configuration (`VITE_API_BASE_URL`):**
   - Read from `import.meta.env.VITE_API_BASE_URL`, normalized (trailing slash trimmed).
   - Never hardcoded. If unset, `api.ts` returns a structured `ApiClientError` with code `API_NOT_CONFIGURED` so pages show a clear setup message pointing to `frontend/.env.local`.
2. **Exact TypeScript Contracts (`src/types/api.ts`):**
   - Strictly typed interfaces mirroring every Pydantic schema in `backend/api/schemas.py` and `docs/openapi.yaml` (zero `any`).
   - Standard backend error envelope parsed cleanly: `{ error: { code, message, requestId } }`.
3. **Reusable API Client (`src/lib/api.ts`):**
   - Typed helper `apiRequest<T>(path, options)` using native `fetch` + `AbortSignal` support.
   - Automatically sends `Accept: application/json`, `Content-Type: application/json` (for mutations), and optional `X-Admin-Key` only for admin endpoints.
   - Typed functions for every documented endpoint:
     - `getHealth()`
     - `listGrounds(params?)`
     - `createGround(payload, adminKey)`
     - `updateGround(groundId, payload, adminKey)`
     - `deleteGround(groundId, adminKey)`
     - `getGroundStations(groundId, radiusKm?)`
     - `getLatestObservation(groundId, sim?)`
     - `getObservationHistory(groundId, hours?)`
     - `getForecastWindows(groundId, hours?, slotLengthHrs?)`
     - `getConfidenceDetail(groundId, sim?)`
     - `compareGrounds(groundIds, sim?)`
     - `getRecommendations(groundIds, options?)`
     - `getAdminIngestionStatus(adminKey, limit?)`
4. **Resilience & Honest States:**
   - Every view explicitly handles 4 states: **Loading** (skeleton/spinner), **Error / Backend Unreachable** (shows HTTP status, `code`, `requestId`, and Retry button), **Empty** (honest explanation when no grounds or no real history exist), and **Populated**.
   - Simulation calls (`staleStationIds`, `ageOffsetMins`) pass query parameters directly to `/v1/compare`, `/v1/recommendations`, `/v1/grounds/{id}/confidence`, and `/v1/grounds/{id}/observations/latest` — completely stateless and non-destructive.

---

## 7. Responsive Design Strategy

Designed mobile-first with Tailwind breakpoints (`sm: 640px`, `md: 768px`, `lg: 1024px`, `xl: 1280px`) and verified at **Desktop (`1440px`)** and **Mobile (`390px`)**:

- **Navigation:** Horizontal nav links on `lg+`; clean collapsible hamburger drawer on mobile/tablet so zero links clip or wrap awkwardly.
- **Grids & Cards:** 1-column stack on mobile (`390px`), 2-column on tablet, 3-column (or 2–4 column on Compare) on desktop.
- **Charts (Recharts):** Wrapped in `ResponsiveContainer width="100%"` inside fixed-height containers (`h-64 sm:h-80`) with shortened tick labels on narrow screens.
- **Maps (Leaflet):** Responsive container (`h-[380px] md:h-[520px]`) with touch-friendly controls and legend stacked below on mobile or beside on desktop.
- **Tables (Station Weights, Ingestion Runs, CPCB Table):** Wrapped in `overflow-x-auto` containers with sensible minimum widths so the outer page never suffers horizontal overflow (`scrollWidth <= clientWidth`).

---

## 8. Testing & Verification Strategy

After every implementation phase, we will run and report actual outputs of:

1. **Static & Build Verification:**
   - `npx tsc --noEmit` (strict TypeScript compilation check)
   - `npm run lint` (ESLint verification)
   - `npm run build` (Vite production bundle verification)
2. **Live Interactive & Visual Verification (via Browser + Local FastAPI Backend where available):**
   - Desktop (`1440px`) and Mobile (`390px`) layout check on every route
   - Zero browser console errors and zero unhandled network/runtime errors
   - Zero horizontal overflow (`document.documentElement.scrollWidth <= window.innerWidth`)
   - Verification of loading, error/offline, empty, and populated API states
   - Verification of stateless simulation controls (`+4 hrs stale`, offline station toggle, `SIMULATION ACTIVE` banner, reset)
   - Verification of Recharts rendering, Leaflet map + markers + connectors + popups, and Admin `X-Admin-Key` flow
3. **Documentation:**
   - Update `frontend/walkthrough.md` after every phase with implemented changes, file list, exact commands run, verbatim outputs, desktop/mobile verification, and known limitations.

---

## 9. Incremental Implementation Phases (With Approval Gates)

Each phase ends at a **Step Gate** where work stops, results are verified, `frontend/walkthrough.md` is updated, and your approval is requested before continuing.

| Phase | Scope | Key Deliverables |
| :--- | :--- | :--- |
| **Phase 1: Foundation & API Layer** | Scaffold Vite + React + TS (`strict`) + Tailwind + ESLint, design tokens, shared layout (`AppShell`, `Navbar`, `Footer`), common badges/state cards, `src/types/api.ts`, `src/lib/api.ts`, `src/lib/format.ts`, and hooks. | Runnable SPA shell with navigation, `.env.example`, passing `tsc --noEmit`, `lint`, and `build`. |
| **Phase 2: Landing Page & Dashboard** | Build `LandingPage` (`/`) and `DashboardPage` (`/dashboard`) with overview KPIs, city filter, ground cards, decoupled PM2.5 + Confidence + Indicative CPCB + best 2-hour CAMS forecast slot, and honest empty/offline states. | Complete entry experience and live-API dashboard verified on desktop & mobile. |
| **Phase 3: Ground Comparison (Hero Screen) & Recommendation Details** | Build `ComparisonPage` (`/compare`) with 2–4 ground selector, side-by-side cards, `P/F/M/R/D_pen` factor breakdown bars, active hard caps, and stateless simulation controls (`+4 hrs` / offline station) + `RecommendationPage` (`/recommendations`) with full audit trail and station weights table. | Complete core hackathon demo flow verified with simulation toggling and desktop/mobile checks. |
| **Phase 4: Interactive Map (Leaflet) & Analytics (Recharts)** | Build `MapPage` (`/map`) with verified ground & station markers, km distance connectors, popups, and legend + `AnalyticsPage` (`/analytics`) with real-history trend chart (honest empty state when no history), CAMS hourly forecast chart, and ground comparison chart. | Interactive geospatial and chart views verified for rendering and mobile responsiveness. |
| **Phase 5: Methodology, Admin Operations & Final Polish** | Build `MethodologyPage` (`/methodology`) and `AdminPage` (`/admin` — health, `X-Admin-Key` session, ingestion status, ground CRUD), perform full end-to-end QA across all 8 routes at `1440px` and `390px`, confirm AWS Amplify SPA routing readiness (`frontend/public/_redirects` or Amplify rewrite note), and finalize `frontend/walkthrough.md`. | Production-ready frontend passing TypeScript, ESLint, Vite build, and full desktop/mobile browser checks. |


---

# Part II — Premium UI/UX Redesign & Branding Plan (v2)

> **Status:** Phase 1 Complete · Phase 2 (Branding & Design System) Already Built & Verified · **Paused Before Phase 3 (Shared Layout) Awaiting Approval & Verified Developer Profile URL**
> **Scope:** Strictly inside `frontend/` on branch `feat/ui` — zero backend, infrastructure, or API contract changes.

---

## 10. Existing Frontend Architecture Analysis & Identified Design Problems

### What Already Exists and Works (Preserved 100%)
- **Stack:** React 19, TypeScript 5.8 (`strict: true`, zero `any`), Vite 6, Tailwind CSS v4, React Router v7, Recharts, Leaflet / React-Leaflet, Lucide React, Fetch API.
- **Live AWS Integration (`ap-southeast-2`):** `src/lib/api.ts` + `src/types/api.ts` wired to `VITE_API_BASE_URL` (no hardcoded URLs), serving live OpenAQ station observations, Open-Meteo CAMS forecasts, stateless simulation parameters (`staleStationIds`, `ageOffsetMins`), and admin CRUD (`X-Admin-Key` held strictly in React state / opt-in `sessionStorage`).
- **Existing 8 Operational Pages:** `/`, `/dashboard`, `/compare`, `/map`, `/analytics`, `/recommendations`, `/methodology`, `/admin`.
- **Amplify Gen 3 Static Routing:** `frontend/scripts/copy-spa-routes.mjs` emits per-route `dist/<route>/index.html` + `dist/404.html` so deep links and page refreshes return `200 OK` on `https://clear-air-window-axt9ih.amplify.app`.

### Design Weaknesses Identified
1. **Generic AI-template appearance:** Original UI relied on default Tailwind `slate`/`teal` styling, unstyled fallback system fonts, and a generic `Sparkles` pill badge in the hero.
2. **Basic placeholder logo:** Original icon lacked an architectural clear-window / atmospheric identity and light/dark brand variants.
3. **Crowded navigation & missing product pages:** All 7 operational tools sat directly in the top bar with no dedicated **Home**, **Features**, **About Us**, or **Contact & Support** storytelling flow.
4. **Incomplete footer & missing legal pages:** Footer lacked the brand logo, copyright line, GitHub Repository & Developer Profile links, and the required **PLATFORM / LEGAL / CONNECT** structure; `/terms`, `/privacy`, and `/credits` did not exist.
5. **Homepage depth:** Needed a calm, structured 8-section editorial homepage featuring a real live-API preview component instead of generic cards.

---

## 11. Brand Identity, Original Logo & Design System (Completed in Phase 2)

- **Brand Personality:** Trustworthy, transparent, scientific yet human-centered, restrained, and production-ready.
- **Original Logo Concept (`BrandLogo.tsx`, `src/assets/logo.svg`, `public/favicon.svg`, plus `public/logo.svg` in Phase 3):** An architectural square window frame opening onto a calm atmospheric horizon with a subtle clearing sun disc and two rising airflow contours, paired with a geometric `Clear Air Window` wordmark that adapts cleanly to light and dark surfaces.
- **Color Palette & Tokens (`src/index.css`):**
  - Primary Forest: `#0F2A22` (`forest-950`), `#143A2F` (`forest-900`), `#174035` (`forest-800`), `#1F5445` (`forest-700`)
  - Muted Botanical Green: `#4A7566` (`sage-600`), `#CADCD3` (`sage-200`), `#E6EFEA` (`sage-100`), `#F2F7F4` (`sage-50`)
  - Warm Off-White & Surfaces: `#F6F5F0` (`canvas`), `#FFFFFF` (`surface`), `#EFECE4` (`surface-muted`), `#E0DDD4` (`stone-border`), `#CBC6BA` (`stone-strong`)
  - Charcoal Ink: `#18201D` (`ink-900`), `#34403C` (`ink-700`), `#4A5652` (`ink-600`), `#687570` (`ink-500`)
  - Restrained Atmospheric Blue Accent: `#245B7A` (`sky-accent`), `#EAF2F7` (`sky-tint`), `#C1D6E4` (`sky-border`)
  - Semantic states: Sage/Emerald (success), Amber (warning / simulation banner), Rose (error), with strictly decoupled styling between Air Quality (`Indicative CPCB`) and Evidence (`ConfidenceBadge`).
- **Typography (`index.html` + `index.css`):** `Plus Jakarta Sans` (display headings), `DM Sans` (readable body), `IBM Plex Mono` (`tabular-nums` for sensor readings, distances, coordinates, and timestamps).
- **Reusable Primitives:** `Button` / `ButtonLink` (`Button.tsx` + `buttonStyles.ts`), `Card` (`Card.tsx`), `BrandLogo`, upgraded `PageHeader`, `StateCard`, and all domain badges with `:focus-visible` outlines and `prefers-reduced-motion` support.

---

## 12. Navigation, Homepage, Page Architecture & Footer Structure

### Main Navigation & Workspace Bar
- **Main Top Navbar (`Navbar.tsx`):** `<BrandLogo />` on left → **Home (`/`) · Features (`/features`) · About Us (`/about`) · Contact & Support (`/contact`)** → Primary CTA **Explore Dashboard (`/dashboard`)** + accessible mobile drawer containing both main navigation and live workspace shortcuts.
- **Workspace Sub-Navigation (`WorkspaceNav.tsx`):** Appears cleanly on operational product routes (`/dashboard`, `/compare`, `/map`, `/analytics`, `/recommendations`, `/methodology`, `/admin`) so all 7 existing live tools remain 1 click away without crowding the public header.

### Complete 8-Section Homepage (`/`)
1. **Hero:** `"Find the Right Window for Every Outdoor Moment."`, concise description, **Explore Dashboard** + **Discover How It Works** CTAs, and an original architectural environmental-window visual (no chatbot styling).
2. **Platform Overview:** 4 structured blocks — Understand Air Quality, Compare Campus Grounds, Explore Environmental Trends, Discover Activity Windows.
3. **How It Works:** Clean 4-step workflow (Collect observations → Evaluate freshness & confidence → Analyze ground conditions & forecasts → Present activity-window insights).
4. **Why Clear Air Window?:** Confidence-aware insights, ground-specific data, observation freshness, transparent recommendations, human-readable presentation.
5. **Features Preview:** Real live-API campus preview widget powered by `useGrounds()` (shows live grounds when connected or an honest status state — zero fabricated screenshots or readings).
6. **Data Transparency:** Clear explanation distinguishing Air-Quality Category (`µg/m³` + indicative India CPCB), Data Confidence (`0–100`), and Observation Freshness (`observedAtUtc` vs `ingestedAtUtc`).
7. **Call to Action:** Clear invitation to launch the live Dashboard or Ground Comparison.
8. **Professional Footer:** Consistent across all pages.

### Complete 14-Route Architecture (All Added to `copy-spa-routes.mjs`)
- **Public Product & Trust Pages:** `/` (`LandingPage`), `/features` (`FeaturesPage`), `/about` (`AboutPage`), `/contact` (`ContactPage` — genuine support links + FAQ, zero fake contact form), `/terms` (`TermsPage`), `/privacy` (`PrivacyPage`), `/credits` (`PhotoCreditsPage`).
- **Preserved & Restyled Live Workspace Pages:** `/dashboard`, `/compare`, `/map`, `/analytics`, `/recommendations`, `/methodology`, `/admin`.

### Professional 3-Column Dark-Forest Footer (`Footer.tsx`)
- Brand `<BrandLogo variant="dark" />`, concise platform description, upstream attribution line (OpenAQ, Open-Meteo CAMS, OpenStreetMap, India CPCB), and copyright notice.
- **PLATFORM:** Home (`/`) · Features (`/features`) · About Us (`/about`) · Contact & Support (`/contact`)
- **LEGAL:** Terms & Conditions (`/terms`) · Privacy Policy (`/privacy`) · Photo Credits (`/credits`)
- **CONNECT:** GitHub Repository (`https://github.com/vangimallaroopeswarasaireddy/clear-air-window`) · Developer Profile *(verified URL required from Phani)*

---

## 13. API Preservation, Accessibility, Responsiveness & Testing Strategy

- **API Preservation:** Zero changes to `src/types/api.ts`, `src/lib/api.ts`, `VITE_API_BASE_URL`, error handling, or `X-Admin-Key` session handling.
- **Accessibility:** Semantic landmarks (`header`, `nav`, `main`, `footer`), skip-to-content link, `aria-expanded` / `aria-current` states, WCAG AA contrast on both light warm-stone and dark forest surfaces, keyboard focus rings, and `prefers-reduced-motion`.
- **Responsive Design:** Verified across Desktop (`1440px`), Tablet (`768px`), and Mobile (`390px`) with zero horizontal overflow and responsive Recharts/Leaflet/table containers.
- **Testing:** `npm run typecheck`, `npm run lint`, `npm run build` (plus `copy-spa-routes.mjs` output check), and browser verification of all 14 routes, all navbar/footer/external links, logo navigation, live API states, and zero console errors.

---

## 14. 8-Phase Redesign Roadmap (With Approval Gates)

| Phase | Scope | Status |
| :--- | :--- | :--- |
| **Phase 1 — Project Analysis** | Inspect repo, identify weaknesses, prepare `frontend/implementation-plan.md`, identify missing verified links. | **Completed** |
| **Phase 2 — Branding** | Original SVG logo (`BrandLogo`, `logo.svg`, `favicon.svg`), forest/warm-stone color tokens, typography, reusable `Button`/`Card`/badge primitives. | **Completed & Verified** (`0` TS/ESLint/build errors) |
| **Phase 3 — Shared Layout** | Copy `public/logo.svg`, redesign `Navbar` (`Home`, `Features`, `About Us`, `Contact & Support` + `Explore Dashboard`), add `WorkspaceNav`, build 3-column dark-forest `Footer` (`PLATFORM`, `LEGAL`, `CONNECT`), update `AppShell` with skip-link. | **Next — Awaiting Approval & Verified Developer Profile URL** |
| **Phase 4 — Homepage** | Build complete 8-section editorial homepage with real live-API preview component and original environmental visual. | Pending |
| **Phase 5 — Information & Legal Pages** | Build `FeaturesPage`, `AboutPage`, `ContactPage` (FAQ + verified support channels, no fake form), `TermsPage`, `PrivacyPage`, `PhotoCreditsPage`, wire routes in `App.tsx` & `copy-spa-routes.mjs`. | Pending |
| **Phase 6 — Product Dashboard & Workspace Upgrade** | Restyle Dashboard, Comparison, Map, Analytics, Recommendations, Methodology, and Admin pages into the new forest/warm-stone visual system while keeping 100% of API features working. | Pending |
| **Phase 7 — Responsiveness & Accessibility** | Test Desktop (`1440px`), Tablet (`768px`), and Mobile (`390px`), keyboard navigation, contrast, focus states, and overflow across all 14 routes. | Pending |
| **Phase 8 — Final Testing & Documentation** | Final `typecheck`, `lint`, `build`, browser & live API verification, complete `frontend/walkthrough.md`, and Windows CMD push instructions. | Pending |
