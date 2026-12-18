# Clear Air Window — Frontend Walkthrough

> **Owner:** Member 1 — Phani (`feat/ui`, owns `frontend/`)

---

## Phase 1: Foundation & API Layer (Completed)

### 1. Plain-Language Summary
Set up the complete React + TypeScript (`strict: true`) + Vite + Tailwind CSS + ESLint foundation inside `frontend/`. Built the exact OpenAPI-aligned TypeScript contract (`src/types/api.ts`), reusable Fetch API client (`src/lib/api.ts`) using `VITE_API_BASE_URL`, UTC/IST formatting utilities (`src/lib/format.ts`), React hooks (`useApiResource`, `useGrounds`, `useAdminSession`), responsive header/mobile drawer + attribution footer (`AppShell`, `Navbar`, `Footer`), visually distinct domain badges (Confidence vs Indicative CPCB vs Freshness vs Source Type vs Verdict vs Simulation Banner), and all 8 route shells ready for Phases 2–5.

### 2. Files Created
- Configuration & Assets:
  - `frontend/package.json`, `frontend/package-lock.json`
  - `frontend/tsconfig.json`, `frontend/vite.config.ts`, `frontend/eslint.config.js`
  - `frontend/.env.example`, `frontend/index.html`
  - `frontend/public/favicon.svg`, `frontend/public/_redirects`
  - `frontend/src/assets/logo.svg`, `frontend/src/index.css`
- API Layer & Hooks:
  - `frontend/src/types/api.ts`
  - `frontend/src/lib/api.ts`
  - `frontend/src/lib/format.ts`
  - `frontend/src/hooks/useApiResource.ts`
  - `frontend/src/hooks/useGrounds.ts`
  - `frontend/src/hooks/useAdminSession.ts`
- Shared Layout & Common Components:
  - `frontend/src/components/layout/Navbar.tsx`
  - `frontend/src/components/layout/Footer.tsx`
  - `frontend/src/components/layout/AppShell.tsx`
  - `frontend/src/components/common/ConfidenceBadge.tsx`
  - `frontend/src/components/common/CpcbBandBadge.tsx`
  - `frontend/src/components/common/FreshnessBadge.tsx`
  - `frontend/src/components/common/SourceTypeBadge.tsx`
  - `frontend/src/components/common/VerdictBadge.tsx`
  - `frontend/src/components/common/SimulationBanner.tsx`
  - `frontend/src/components/common/StateCard.tsx`
  - `frontend/src/components/common/PageHeader.tsx`
- Routing Shell & Entry Points:
  - `frontend/src/App.tsx`, `frontend/src/main.tsx`
  - `frontend/src/pages/LandingPage.tsx`, `DashboardPage.tsx`, `ComparisonPage.tsx`, `MapPage.tsx`, `AnalyticsPage.tsx`, `RecommendationPage.tsx`, `MethodologyPage.tsx`, `AdminPage.tsx`

### 3. Exact Commands Executed & Verbatim Outputs

1. **Install Dependencies:**
   ```powershell
   Set-Location frontend; npm.cmd install
   ```
   ```text
   added 237 packages, and audited 244 packages in 1m
   found 0 vulnerabilities
   ```

2. **TypeScript Typecheck, ESLint & Production Build:**
   ```powershell
   Set-Location frontend; npm.cmd run typecheck; npm.cmd run lint; npm.cmd run build
   ```
   ```text
   > clear-air-window-frontend@0.1.0 typecheck
   > tsc --noEmit

   > clear-air-window-frontend@0.1.0 lint
   > eslint .

   > clear-air-window-frontend@0.1.0 build
   > vite build

   vite v6.4.6 building for production...
   ✓ 1664 modules transformed.
   dist/index.html                   0.72 kB │ gzip:  0.43 kB
   dist/assets/index-BSgIM6m6.css   40.00 kB │ gzip: 11.98 kB
   dist/assets/index-BK_we6BQ.js   300.98 kB │ gzip: 93.61 kB
   ✓ built in 3.59s
   ```

### 4. Browser Verification (Desktop `1440px` & Mobile `390px`)
- Started Vite dev server (`npm.cmd run dev` on `http://localhost:5173/`) and verified with the browser QA verifier:
  - **Console & Page Errors:** `0` errors across all routes and viewports.
  - **Desktop (`1440x900`):** Verified landing heading, API status card (`VITE_API_BASE_URL not set` honest prompt), distinct Confidence vs Indicative CPCB badges, header navigation, footer attributions (OpenAQ, Open-Meteo CAMS, OpenStreetMap, India CPCB), route navigation (`/dashboard`, `/compare`, `/admin`), and **0 horizontal overflow** (all top-level elements within `1440px`).
  - **Mobile (`390x844`):** Verified **0 horizontal overflow** (all elements `<= 375.2px` inside `390px` viewport), hamburger menu opens displaying all 7 routes, and clicking `Methodology` navigates to `/methodology` and closes the drawer cleanly.

### 5. Known Limitations / Remaining Work
- Feature content for **Phase 2** (Landing Page + Dashboard), **Phase 3** (Ground Comparison + Recommendation Details), **Phase 4** (Interactive Map + Analytics), and **Phase 5** (Methodology + Admin Operations) will be implemented incrementally after each approval gate.


---

## Phase 2: Landing Page & Dashboard (Completed)

### 1. Plain-Language Summary
Implemented the full **Landing Page** (`/`) and **Dashboard Page** (`/dashboard`). The Landing Page presents the hero section ("Choose the Right Window for Outdoor Activities"), CTAs ("Explore Dashboard", "Learn How It Works"), conceptual stale-vs-fresh explainer card, 4 feature cards, 3-step How It Works workflow, and Data Transparency section. The Dashboard connects to `/v1/grounds` and `/v1/grounds/{id}/windows` via `VITE_API_BASE_URL`, rendering overview KPI cards, dynamic city and confidence filters, decoupled ground cards (raw PM2.5 `µg/m³` + Indicative CPCB badge vs Confidence score + Freshness + Source Type, separate `observedAtUtc` and `ingestedAtUtc`, nearest station distance, top 2-hour CAMS forecast window, and evidence-framed activity verdict), and honest loading / empty / offline states with zero fabricated readings.

### 2. Files Created or Modified
- Created:
  - `frontend/src/hooks/useGroundWindowsMap.ts`
  - `frontend/src/components/dashboard/OverviewStats.tsx`
  - `frontend/src/components/dashboard/GroundFilters.tsx`
  - `frontend/src/components/dashboard/GroundCard.tsx`
- Modified:
  - `frontend/src/pages/LandingPage.tsx`
  - `frontend/src/pages/DashboardPage.tsx`
  - `frontend/walkthrough.md`

### 3. Exact Commands Executed & Verbatim Outputs
```powershell
Set-Location frontend; npm.cmd run typecheck; npm.cmd run lint; npm.cmd run build
```
```text
> clear-air-window-frontend@0.1.0 typecheck
> tsc --noEmit

> clear-air-window-frontend@0.1.0 lint
> eslint .

> clear-air-window-frontend@0.1.0 build
> vite build

vite v6.4.6 building for production...
✓ 1669 modules transformed.
dist/index.html                   0.72 kB │ gzip:  0.43 kB
dist/assets/index-BJ5zWFgJ.css   44.68 kB │ gzip: 12.70 kB
dist/assets/index-C_sWU6ly.js   328.67 kB │ gzip: 99.99 kB
✓ built in 3.18s
```

### 4. Browser Verification (Desktop `1440px` & Mobile `390px`)
- Verified `http://localhost:5173/` and `http://localhost:5173/dashboard` across desktop (`1440x900`) and mobile (`390x844`):
  - **Console & Page Errors:** `0` errors across all routes and button interactions.
  - **Desktop (`1440x900`):** Confirmed LandingPage hero, CTAs, Why Confidence Matters card, 4 feature cards, 3-step `#how-it-works`, Data Transparency section, navigation to `/dashboard`, decoupled-axes banner, honest `NETWORK_ERROR` state when backend `127.0.0.1:8000` is stopped, working `Retry Request` button, and **0 horizontal overflow** across 284 inspected elements.
  - **Mobile (`390x844`):** Confirmed clean stacked cards and **0 horizontal overflow** (`maxRight: 375.2px <= 390px`) on both `/` and `/dashboard`.

### 5. Known Limitations / Remaining Work
- **Phase 3:** Ground Comparison (`/compare` with 2–4 grounds, factor breakdown bars `P/F/M/R/D_pen`, stateless simulation controls) and Recommendation Details (`/recommendations` audit trail).
- **Phase 4:** Interactive Map (`/map` with Leaflet markers & distance connectors) and Environmental Analytics (`/analytics` with Recharts).
- **Phase 5:** Data Sources & Methodology (`/methodology`), Admin & Operations (`/admin`), and final end-to-end QA.


---

## Phase 3: Ground Comparison & Recommendation Details (Completed)

### 1. Plain-Language Summary
Implemented the **Ground Comparison Page** (`/compare`, the hackathon hero screen) and the **Recommendation Details Page** (`/recommendations`). `/compare` allows selecting 2–4 campus grounds (synced via URL query parameters), displays the overall verdict rationale, side-by-side decoupled PM2.5 + Confidence columns, factor breakdown bars (`Proximity /35`, `Freshness /35`, `Completeness /15`, `Reliability /15`, `Disagreement Penalty -15..0`), active hard-cap chips, best 2-hour CAMS forecast slots, and **Stateless Simulation Controls** (`Simulate Stale +4 hrs`, age offset presets, per-station stale/offline toggles) with the prominent `SIMULATION ACTIVE — STORED DATA UNCHANGED` banner. `/recommendations` displays the full audit trail: selected ground(s) and duration (`1–4h`), recommended practice window, station weight shares table (`overflow-x-auto`), ranked CAMS practice slots, disclosures, active guardrails, and CPCB/model methodology notes.

### 2. Files Created or Modified
- Created:
  - `frontend/src/components/comparison/FactorBreakdownBars.tsx`
  - `frontend/src/components/comparison/GroundSelector.tsx`
  - `frontend/src/components/comparison/SimulationControls.tsx`
  - `frontend/src/components/comparison/ComparisonColumn.tsx`
  - `frontend/src/components/recommendation/VerdictSummaryCard.tsx`
  - `frontend/src/components/recommendation/StationWeightsTable.tsx`
  - `frontend/src/components/recommendation/AuditTrailPanel.tsx`
- Modified:
  - `frontend/src/pages/ComparisonPage.tsx`
  - `frontend/src/pages/RecommendationPage.tsx`
  - `frontend/walkthrough.md`

### 3. Exact Commands Executed & Verbatim Outputs
```powershell
Set-Location frontend; npm.cmd run typecheck; npm.cmd run lint; npm.cmd run build
```
```text
> clear-air-window-frontend@0.1.0 typecheck
> tsc --noEmit

> clear-air-window-frontend@0.1.0 lint
> eslint .

> clear-air-window-frontend@0.1.0 build
> vite build

vite v6.4.6 building for production...
✓ 1677 modules transformed.
dist/index.html                   0.72 kB │ gzip:   0.43 kB
dist/assets/index-CYZ9Uvks.css   49.28 kB │ gzip:  13.37 kB
dist/assets/index-Ck-jpSWN.js   371.81 kB │ gzip: 108.06 kB
✓ built in 3.50s
```

### 4. Browser Verification (Desktop `1440px` & Mobile `390px`)
- Verified `http://localhost:5173/compare` and `http://localhost:5173/recommendations` across desktop (`1440x900`) and mobile (`390x844`):
  - **Console & Page Errors:** `0` errors across all interactions.
  - **Interactive Simulation Test (`/compare` at `1440x900`):** Clicked `"Simulate Stale (+4 hrs)"` -> confirmed URL updated to `?ageOffsetMins=240` and amber banner `"SIMULATION ACTIVE — STORED DATA UNCHANGED"` (`Age offset: +240 min`) appeared; clicked `"Reset Simulation"` -> confirmed query parameter and banner cleared cleanly.
  - **Desktop Overflow Check (`1440x900`):** `0` horizontal overflow on `/compare` (`145` elements, `maxRight <= 1360px`) and `/recommendations` (`116` elements, `maxRight <= 1360px`).
  - **Mobile Overflow Check (`390x844`):** `0` horizontal overflow on `/compare?ageOffsetMins=240` (`162` elements, `maxRight: 375.2px <= 390px`) and `/recommendations` (`116` elements, `maxRight: 375.2px <= 390px`).

### 5. Known Limitations / Remaining Work
- **Phase 4:** Interactive Map (`/map` using Leaflet + React-Leaflet) and Environmental Analytics (`/analytics` using Recharts).
- **Phase 5:** Data Sources & Methodology (`/methodology`), Admin & Operations (`/admin`), and final end-to-end verification.


---

## Phase 4: Interactive Map (Leaflet) & Environmental Analytics (Recharts) (Completed)

### 1. Plain-Language Summary
Implemented the **Interactive Map Page** (`/map`) using Leaflet and React-Leaflet and the **Environmental Analytics Page** (`/analytics`) using Recharts. The Map Page plots only verified API-supplied campus ground coordinates and nearby OpenAQ station coordinates (zero invented locations), renders color-coded freshness markers (solid outline for reference monitors, dashed outline for stationary sensors), draws dashed distance connectors with hover `km` tooltips between the selected ground and its nearby stations, keeps OpenStreetMap attribution visible, and includes a radius filter (`10 / 25 / 50 km`), legend, popups, and a scrollable nearby-stations table. The Analytics Page provides ground selector, history window filters (`6h / 24h / 72h / 168h`), and forecast horizon filters (`24h / 48h / 72h`), rendering real ingested PM2.5/PM10 history trends (showing an honest empty state when `hasRealHistory === false` — zero synthetic curves), Open-Meteo CAMS hourly model forecast area chart clearly badged `Model Forecast (CAMS ~45 km)`, two separated ground-wise bar charts (PM2.5 `µg/m³` vs Data Confidence `0–100`), and a scrollable observation history table.

### 2. Files Created or Modified
- Created:
  - `frontend/src/components/maps/MapLegend.tsx`
  - `frontend/src/components/maps/CampusAirMap.tsx`
  - `frontend/src/components/charts/HistoryTrendChart.tsx`
  - `frontend/src/components/charts/ForecastWindowChart.tsx`
  - `frontend/src/components/charts/GroundComparisonChart.tsx`
- Modified:
  - `frontend/src/pages/MapPage.tsx`
  - `frontend/src/pages/AnalyticsPage.tsx`
  - `frontend/walkthrough.md`

### 3. Exact Commands Executed & Verbatim Outputs
```powershell
Set-Location frontend; npm.cmd run typecheck; npm.cmd run lint; npm.cmd run build
```
```text
> clear-air-window-frontend@0.1.0 typecheck
> tsc --noEmit

> clear-air-window-frontend@0.1.0 lint
> eslint .

> clear-air-window-frontend@0.1.0 build
> vite build

vite v6.4.6 building for production...
✓ 2140 modules transformed.
rendering chunks...
computing gzip size...
dist/index.html                   0.72 kB │ gzip:   0.43 kB
dist/assets/index-Wtj6txkz.css   50.41 kB │ gzip:  13.54 kB
dist/assets/index-CPCh8lRH.js   978.01 kB │ gzip: 276.60 kB
✓ built in 10.43s
```

### 4. Browser Verification (Desktop `1440px` & Mobile `390px`)
- Verified `http://localhost:5173/map` and `http://localhost:5173/analytics` across desktop (`1440x900`) and mobile (`390x844`):
  - **Console & Page Errors:** `0` errors across all routes and viewports.
  - **Desktop (`1440x900`):** Verified `"Interactive Map"` and `"Environmental Analytics"` headings, `"Zero synthetic history:"` notice banner, honest `NETWORK_ERROR` alert when backend `127.0.0.1:8000` is stopped, and **0 horizontal overflow** (`maxRight <= 1360px`).
  - **Mobile (`390x844`):** Verified clean stacked layout and **0 horizontal overflow** (`maxRight: 375.2px <= 390px`) on both `/map` and `/analytics`.

### 5. Known Limitations / Remaining Work
- **Phase 5 (Final):** Build **Data Sources & Methodology** (`/methodology`) and **Admin & Operations** (`/admin` — health, `X-Admin-Key` session, ingestion status, Ground CRUD), split Leaflet/Recharts vendor chunks in `vite.config.ts` to eliminate Vite's 500 kB chunk-size warning, verify the full live-API flow when backend is running, and perform final end-to-end QA across all 8 routes.


---

## Phase 5: Methodology, Admin Operations & Final Polish (Completed)

### 1. Plain-Language Summary
Completed the final two pages (**Data Sources & Methodology** at `/methodology` and **Admin & Operations** at `/admin`) and added vendor chunk splitting in `frontend/vite.config.ts`. `/methodology` documents OpenAQ v3 ground stations vs Open-Meteo CAMS Global (~45 km grid) forecasts, exact Haversine + exponential-decay weighted PM2.5 formula, separate `observedAtUtc` vs `ingestedAtUtc` freshness tiers, India CPCB 6-band table (with short-interval indicative warning and US EPA May 2024 scale difference), piecewise confidence scoring (`P / F / M / R / D_pen`), the 4 hard-cap guardrails, analytical unit-test vectors (explicitly labelled reference-only, not live readings), verdict rules, and platform limitations. `/admin` displays public `/v1/health` status, a secure `X-Admin-Key` session form (held strictly in React memory or opt-in tab `sessionStorage`, never hardcoded or stored in `localStorage`), `/v1/admin/ingestion-status` provider health and run logs table, and full Ground Management CRUD (`POST /v1/grounds`, `PUT /v1/grounds/{id}`, `DELETE /v1/grounds/{id}`) with client-side validation.

### 2. Files Created or Modified
- Created:
  - `frontend/src/components/admin/AdminAuthBar.tsx`
  - `frontend/src/components/admin/SystemHealthPanel.tsx`
  - `frontend/src/components/admin/IngestionRunsTable.tsx`
  - `frontend/src/components/admin/GroundCrudPanel.tsx`
- Modified:
  - `frontend/src/pages/MethodologyPage.tsx`
  - `frontend/src/pages/AdminPage.tsx`
  - `frontend/vite.config.ts` (added `manualChunks` for `react-vendor`, `leaflet-vendor`, `recharts-vendor`, and `icons-vendor`)
  - `frontend/walkthrough.md`

### 3. Exact Commands Executed & Verbatim Outputs

1. **Final TypeScript Typecheck, ESLint & Production Build:**
   ```powershell
   Set-Location frontend; npm.cmd run typecheck; npm.cmd run lint; npm.cmd run build
   ```
   ```text
   > clear-air-window-frontend@0.1.0 typecheck
   > tsc --noEmit

   > clear-air-window-frontend@0.1.0 lint
   > eslint .

   > clear-air-window-frontend@0.1.0 build
   > vite build

   vite v6.4.6 building for production...
   ✓ 2145 modules transformed.
   rendering chunks...
   computing gzip size...
   dist/index.html                            1.06 kB │ gzip:   0.51 kB
   dist/assets/index-awPi3suW.css            51.61 kB │ gzip:  13.71 kB
   dist/assets/icons-vendor-DmJDBsXs.js      21.88 kB │ gzip:   5.00 kB
   dist/assets/react-vendor-BDORgi_i.js      52.16 kB │ gzip:  18.40 kB
   dist/assets/leaflet-vendor-Fbh8k4IA.js   154.90 kB │ gzip:  45.12 kB
   dist/assets/index-CRPs9zi0.js            372.09 kB │ gzip: 101.26 kB
   dist/assets/recharts-vendor-C3hSwGx6.js  418.25 kB │ gzip: 113.00 kB
   ✓ built in 5.63s
   ```

2. **Git Branch, Ownership & Ignore Verification:**
   ```powershell
   git status --short; git branch --show-current; git check-ignore -v frontend/.env.local frontend/node_modules frontend/dist
   ```
   ```text
   ?? frontend/
   feat/ui
   .gitignore:2:.env.*	frontend/.env.local
   .gitignore:7:node_modules/	frontend/node_modules
   .gitignore:8:frontend/dist/	frontend/dist
   ```

### 4. Browser Verification (Desktop `1440px` & Mobile `390px`)
- Verified `http://localhost:5173/methodology`, `http://localhost:5173/admin`, and `http://localhost:5173/unknown-route` (404 fallback):
  - **Console & Page Errors:** `0` errors across all routes and viewports.
  - **Interactive Admin Session Test (`/admin`):** Entered placeholder key with `sessionStorage` unchecked -> confirmed `"Key Loaded (Memory Only)"` badge and `"Lock & Clear Key"` button unlocked the protected panels -> clicked `"Lock & Clear Key"` -> confirmed key cleared and `"Protected operations locked"` card restored cleanly.
  - **404 Fallback (`/unknown-route`):** Verified `"Page not found"` empty state and `"Return Home"` link rendered cleanly.
  - **Desktop (`1440x900`):** `0` horizontal overflow on `/methodology`, `/admin`, and `/unknown-route`.
  - **Mobile (`390x844`):** `0` page-level horizontal overflow on `/methodology` (all 3 data tables scroll horizontally inside their own `overflow-x-auto` wrappers) and `/admin`.

### 5. AWS Amplify Hosting Readiness & Known Limitations
- **Amplify Hosting:** `frontend/public/_redirects` (`/* /index.html 200`) is included; set `VITE_API_BASE_URL` in AWS Amplify Environment Variables pointing to the deployed `ap-southeast-2` API Gateway HTTP API URL, and add the Amplify app URL to backend `ALLOWED_ORIGINS` CORS configuration (no wildcard `*`).
- **Live Populated Data Verification:** During local frontend verification, `http://127.0.0.1:8000` was not running, so honest offline/error (`NETWORK_ERROR`) states were verified directly against the browser. Once `backend/api` (FastAPI) and the scheduled ingestion pipeline (or local in-memory seed) are running, all cards, Leaflet markers/connectors, Recharts curves, and `/admin` CRUD mutations automatically render live backend payloads via `VITE_API_BASE_URL`.


---

## Post-Deploy Fix: AWS Amplify Gen 3 SPA Routing (`frontend/amplify.jsonc`)
- **Cause:** On the new AWS Amplify (`.amplify.app`) hosting platform, refreshing deep client-side routes (e.g. `/dashboard`) returned `Not Found` because SPA fallback is configured via `amplify.jsonc` in the app root (`frontend/`).
- **Fix:** Added `frontend/amplify.jsonc` with `"spa_fallback": "/index.html"` and `"deploy": { "install": "npm ci", "build": "npm run build", "output_directory": "dist" }`.
- **Verification:** Re-ran `npm.cmd run typecheck`, `npm.cmd run lint`, and `npm.cmd run build` — all exited `0` (`built in 6.61s`, `0` errors, `0` warnings).


## Post-Deploy Fix #2: Static Per-Route HTML Generation (`frontend/scripts/copy-spa-routes.mjs`)
- **Cause:** Console-configured Amplify Gen 3 monorepo builds (`Root directory: frontend`) did not apply `frontend/amplify.jsonc` `spa_fallback`, causing direct refreshes on `/dashboard` to still return `Not Found`.
- **Fix:** Added `frontend/scripts/copy-spa-routes.mjs` invoked at the end of `npm run build` (`vite build && node scripts/copy-spa-routes.mjs`) to copy `dist/index.html` into `dist/{dashboard,compare,map,analytics,recommendations,methodology,admin}/index.html` and `dist/404.html`. Every route now exists as a real static HTML entry point on Amplify's CDN while keeping clean `BrowserRouter` URLs and query parameters.
- **Verification:** Ran `npm.cmd run typecheck`, `npm.cmd run lint`, and `npm.cmd run build` — all exited `0` (`built in 6.29s`, confirmed all 7 route `index.html` files + `404.html` generated in `dist/`).
