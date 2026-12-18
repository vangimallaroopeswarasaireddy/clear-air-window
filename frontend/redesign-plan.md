# Clear Air Window — Frontend Redesign Plan (Phase 1)

> **Owner:** Member 1 — Phani (`feat/ui`, strictly inside `frontend/`)
> **Status:** Phase 1 Analysis Complete — Awaiting Approval & Verified Links Before Phase 2 Begins
> **Backend & API Contract:** Preserved 100% untouched (`VITE_API_BASE_URL`, `/v1/*` endpoints, `src/types/api.ts`, `src/lib/api.ts`)

---

## 1. Existing Frontend Audit & Identified Weaknesses

An inspection of `frontend/`, `README.md`, and `AGENTS.md` confirmed that all 8 operational pages (`/`, `/dashboard`, `/compare`, `/map`, `/analytics`, `/recommendations`, `/methodology`, `/admin`) are functional and connected to the live `ap-southeast-2` API, with `frontend/scripts/copy-spa-routes.mjs` enabling clean static routing on AWS Amplify Gen 3.

However, the current interface shows clear visual and structural weaknesses that make it feel like a generic AI-generated template rather than a bespoke environmental intelligence product:

1. **Generic Visual Identity & Palette:**
   - Uses default Tailwind `slate-50` + `teal-700` across every surface and a generic `Sparkles` pill badge in the hero.
   - `frontend/src/index.css` references `"Inter"` without actually loading web fonts, falling back to generic system UI typography.
   - `frontend/src/assets/logo.svg` is a basic rounded green square with two wavy lines and a dot — not a distinctive, memorable symbol that communicates a **clear atmospheric window** across light and dark backgrounds.
2. **Cluttered Top-Level Navigation & Missing Brand/Trust Pages:**
   - The current `Navbar` exposes 7 technical tool tabs (`Dashboard`, `Compare`, `Map`, `Analytics`, `Recommendations`, `Methodology`, `Admin`) immediately, with no dedicated **Home**, **Features**, **About Us**, or **Contact & Support** pages.
3. **Incomplete Footer & Missing Legal Pages:**
   - `Footer.tsx` lacks the Clear Air Window logo, copyright notice, GitHub Repository link, Developer Profile link, and the required **PLATFORM / LEGAL / CONNECT** 3-column structure.
   - Dedicated **Terms & Conditions** (`/terms`), **Privacy Policy** (`/privacy`), and **Photo Credits** (`/credits`) pages do not exist yet.
4. **Homepage Storytelling & Real Preview Gap:**
   - The current `LandingPage.tsx` reads like a quick hackathon summary card deck instead of a calm, structured, human-centered product story with a real live-API component preview.
5. **Amplify Static Route Coverage:**
   - Every newly added route (`/features`, `/about`, `/contact`, `/terms`, `/privacy`, `/credits`) must be added to `frontend/scripts/copy-spa-routes.mjs` so direct URL visits and page refreshes return `200 OK` on AWS Amplify Hosting.

---

## 2. Brand Identity, Original Logo & Design System

### Brand Personality
Trustworthy, calm, scientific yet human-centered, transparent, and restrained — inspired by modern atmospheric instrumentation and editorial environmental products.

### Original Logo System (`BrandLogo` Component + SVG Assets)
- **Symbol Concept:** An architectural **window frame opening onto a calm atmospheric horizon** — a crisp geometric square aperture with subtle inner panes and two gentle horizon/airflow contours rising through the open window. Simple, legible at `16px` favicon size and crisp at `48px` header/footer size.
- **Wordmark:** Clean geometric typography (`Clear Air` in deep charcoal/white + `Window` in forest/sage tone, paired with optional micro-descriptor when space permits).
- **Surface Variants:** Reusable `<BrandLogo variant="light" | "dark" showWordmark />` component plus updated `frontend/public/favicon.svg` and `frontend/src/assets/logo.svg` so the exact same mark renders cleanly on light navbars, dark footers, loading states, and browser tabs.

### Color Palette & Design Tokens (`frontend/src/index.css`)
Moving away from generic Tailwind `slate` + `teal` to an organic, architectural palette:

| Token | Hex | Role |
| :--- | :--- | :--- |
| `--color-forest-950` | `#0F2A22` | Deep forest (dark footer surface, primary dark anchors) |
| `--color-forest-800` | `#174035` | Primary brand actions, active states, strong emphasis |
| `--color-forest-700` | `#1F5445` | Hover states, subtle brand links |
| `--color-sage-600` | `#4A7566` | Fresh muted green accents, secondary indicators |
| `--color-sage-100` | `#E6EFEA` | Soft botanical tint for active pills and callouts |
| `--color-canvas` | `#F6F5F0` | Warm off-white page canvas (editorial calm) |
| `--color-surface` | `#FFFFFF` | Elevated cards and data panels |
| `--color-surface-muted` | `#EFECE4` | Subtle recessed metric boxes and table headers |
| `--color-ink-900` | `#18201D` | Charcoal primary headings & numerals |
| `--color-ink-600` | `#4A5652` | Body copy with high WCAG AA contrast |
| `--color-ink-500` | `#687570` | Captions, timestamps, helper text |
| `--color-border-subtle` | `#E0DDD4` | Hairline architectural borders |
| `--color-sky-accent` | `#245B7A` | Restrained atmospheric blue for evidence/confidence accents |

### Typography & Motion
- **Fonts (loaded via Google Fonts with clean fallbacks in `index.html`):**
  - Headings & UI: **`Plus Jakarta Sans`** (clean, grounded geometric precision)
  - Body Copy: **`DM Sans`** (warm, human-centered readability)
  - Sensor Readouts / Timestamps / Coordinates: **`IBM Plex Mono`** with `tabular-nums`
- **Restraint & Accessibility:**
  - Crisp `rounded-lg` / `rounded-xl` corners (no bloated pill-everywhere styling), 1px warm stone borders, ultra-subtle elevation, zero glowing buttons, zero floating decorative blobs, zero glassmorphism gimmicks.
  - Visible keyboard focus rings (`focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-forest-800`) and `@media (prefers-reduced-motion: reduce)` support.
- **Non-Negotiable Domain Integrity Preserved:**
  - Data Confidence (`0–100`) and Air Quality (`µg/m³` + Indicative India CPCB) remain strictly decoupled on separate visual axes.
  - Separate `observedAtUtc` and `ingestedAtUtc` timestamps, explicit `model_forecast` / `model_fallback` tags for Open-Meteo CAMS (~45 km grid), `SIMULATION ACTIVE — STORED DATA UNCHANGED` amber banner, zero medical safety claims, and zero fabricated readings.

---

## 3. Information Architecture & Navigation Strategy

### Primary Navigation Bar (`Navbar.tsx`)
Clean, uncluttered, human-centered top navigation:
- **Left:** Original `<BrandLogo />` linking to `/`
- **Center Links:** `Home` (`/`) · `Features` (`/features`) · `About Us` (`/about`) · `Contact & Support` (`/contact`)
- **Right Primary CTA:** `Explore Dashboard` button (`/dashboard`)
- **Mobile:** Accessible collapsible mobile drawer containing both the 4 main navigation links and quick links to the live Platform Workspace tools.

### Workspace Sub-Navigation Bar (`WorkspaceNav.tsx`)
When a user enters any live operational tool (`/dashboard`, `/compare`, `/map`, `/analytics`, `/recommendations`, `/methodology`, `/admin`), a sleek secondary strip sits cleanly beneath the header giving 1-click access to all 7 existing platform tools (`Dashboard`, `Compare`, `Map`, `Analytics`, `Recommendations`, `Methodology`, `Admin`) — **preserving 100% of existing working functionality without crowding the main navbar**.

### Professional 3-Column Footer (`Footer.tsx`)
Deep forest dark surface (`#0F2A22`) with high-contrast typography, light-variant `<BrandLogo variant="dark" />`, concise platform description, upstream data attribution line (OpenAQ, Open-Meteo CAMS, OpenStreetMap, India CPCB), copyright notice, and the exact 3 required columns:

- **PLATFORM:** Home (`/`) · Features (`/features`) · About Us (`/about`) · Contact & Support (`/contact`)
- **LEGAL:** Terms & Conditions (`/terms`) · Privacy Policy (`/privacy`) · Photo Credits (`/credits`)
- **CONNECT:** GitHub Repository (`https://github.com/vangimallaroopeswarasaireddy/clear-air-window`) · Developer Profile *(awaiting verified URL confirmation from Phani)*

---

## 4. Complete Route Map (14 Real Routes — Zero Broken Links)

| Route | Page | Type |
| :--- | :--- | :--- |
| `/` | `LandingPage.tsx` | Redesigned 7-section premium homepage (with real live-API component preview) |
| `/features` | `FeaturesPage.tsx` | **New:** All 7 real platform capabilities, each linking directly to its working screen |
| `/about` | `AboutPage.tsx` | **New:** Problem, approach, objectives, AWS/tech overview, verified 4-member team roster |
| `/contact` | `ContactPage.tsx` | **New:** Genuine support channels (GitHub repo/issues + verified contact info), FAQ, no fake forms |
| `/terms` | `TermsPage.tsx` | **New:** Platform purpose, acceptable use, environmental/CPCB/forecast accuracy limitations |
| `/privacy` | `PrivacyPage.tsx` | **New:** Exact actual data/API/sessionStorage practices (no unimplemented compliance claims) |
| `/credits` | `CreditsPage.tsx` | **New:** Attribution for original SVGs, Lucide icons, OpenStreetMap tiles, OpenAQ, Open-Meteo, fonts |
| `/dashboard` | `DashboardPage.tsx` | **Preserved & Restyled:** Live grounds overview, KPIs, filters, cards, CAMS 2-hr windows |
| `/compare` | `ComparisonPage.tsx` | **Preserved & Restyled:** 2–4 ground comparison, `P/F/M/R/D_pen` bars, stateless simulation |
| `/map` | `MapPage.tsx` | **Preserved & Restyled:** Leaflet ground/station markers, km connectors, popups, legend |
| `/analytics` | `AnalyticsPage.tsx` | **Preserved & Restyled:** Recharts real history, CAMS hourly forecast, decoupled ground bars |
| `/recommendations` | `RecommendationPage.tsx` | **Preserved & Restyled:** Verdict rationale, station weights table, audit trail |
| `/methodology` | `MethodologyPage.tsx` | **Preserved & Restyled:** Exact scoring formulas, hard caps, CPCB scale reference |
| `/admin` | `AdminPage.tsx` | **Preserved & Restyled:** Public health, `X-Admin-Key` session bar, ingestion logs, Ground CRUD |

*(All 13 non-root paths will be added to `frontend/scripts/copy-spa-routes.mjs` so Amplify Gen 3 serves every route directly with `200 OK`.)*

---

## 5. Missing Verified Information Needed Before Coding

Per strict data-integrity rules (zero invented links, emails, or profiles), please confirm the following before Phase 2 starts:

1. **Developer Profile URL (for Footer → CONNECT → Developer Profile):**
   - Git commit metadata shows username `chukkaphaneendra`, and the repository lives under `vangimallaroopeswarasaireddy`. Please provide the **exact verified URL** you want linked for **Developer Profile** (for example, `https://github.com/chukkaphaneendra`, a LinkedIn URL, or a portfolio URL).
2. **Contact Email (Optional, for Contact & Support & Terms pages):**
   - Because there is no backend contact-form API endpoint, we will NOT build a fake form. We will link the verified GitHub Repository and GitHub Issues page (`https://github.com/vangimallaroopeswarasaireddy/clear-air-window/issues`). Would you also like a verified support email displayed, or keep GitHub Issues as the official support channel?
3. **Team Names on About Us (`/about`):**
   - `README.md` lists `Phani`, `Roopeswara`, `Hasini`, and `Sahithi` with their exact roles. Should we use those verified names as listed in `README.md`, or would you like to provide exact full names?

---

## 6. Incremental Implementation Phases (With Approval Gates)

| Phase | Scope | Verification & Gate |
| :--- | :--- | :--- |
| **Phase 1** *(Current)* | Project analysis, design critique, architecture & redesign plan (`frontend/redesign-plan.md`), identify missing verified links. | Wait for approval & verified links. |
| **Phase 2** | **Branding & Design System:** Original Clear Air Window SVG logo (`BrandLogo.tsx`, `logo.svg`, `favicon.svg`), typography (`Plus Jakarta Sans` + `DM Sans` + `IBM Plex Mono`), forest/sage/warm-stone palette tokens (`index.css`), upgraded reusable button/card/badge primitives & reduced-motion support. | `tsc`, `lint`, `build`, walkthrough update, approval gate. |
| **Phase 3** | **Navigation & Shared Layout:** Redesigned `Navbar` (`Home`, `Features`, `About Us`, `Contact & Support` + `Explore Dashboard` CTA), `WorkspaceNav` sub-bar for live tools, 3-column dark-forest `Footer` (`PLATFORM`, `LEGAL`, `CONNECT`), updated `AppShell`, and `copy-spa-routes.mjs` route list. | `tsc`, `lint`, `build`, desktop/mobile QA, walkthrough update, approval gate. |
| **Phase 4** | **Homepage Redesign:** Complete 7-section `LandingPage.tsx` (Hero with `"Find the Right Window for Every Outdoor Moment."`, original atmospheric-window SVG visual, Platform Overview, 4-step How It Works, Why Clear Air Window, real live-API Platform Features Preview component, CTA). | `tsc`, `lint`, `build`, desktop/mobile QA, walkthrough update, approval gate. |
| **Phase 5** | **Supporting & Legal Pages:** Build `FeaturesPage`, `AboutPage`, `ContactPage` (with real FAQ & genuine support links, zero fake form), `TermsPage`, `PrivacyPage`, and `CreditsPage`, wired into `App.tsx` and `copy-spa-routes.mjs`. | `tsc`, `lint`, `build`, all links & desktop/mobile QA, walkthrough update, approval gate. |
| **Phase 6** | **Existing Product Pages Visual Upgrade:** Restyle `DashboardPage`, `ComparisonPage`, `MapPage`, `AnalyticsPage`, `RecommendationPage`, `MethodologyPage`, `AdminPage`, and their subcomponents into the new forest/warm-stone design system while preserving 100% of API contracts and functionality. | `tsc`, `lint`, `build`, live API desktop/mobile QA, walkthrough update, approval gate. |
| **Phase 7** | **Final Testing & Refinement:** End-to-end verification of all 14 routes, every navbar/footer/external link, logo navigation, live API states, responsive `1440px` & `390px` layouts, `0` console errors, `0` overflow, final `frontend/walkthrough.md`, and Windows CMD push instructions. | Final verification report & ready to push `feat/ui`. |
