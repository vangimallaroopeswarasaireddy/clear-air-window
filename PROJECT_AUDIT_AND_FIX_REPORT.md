# Clear Air Window — Complete Audit, Bug-Fix & Release Readiness Report

- **Date:** `2026-12-19`
- **Repository:** `https://github.com/vangimallaroopeswarasaireddy/clear-air-window`
- **Branch / Base Commit:** `main` at `c2032ea12128dbb3e33aab5997e1938550f858ca` (PR #22)
- **AWS Region:** `ap-southeast-2` (Asia Pacific — Sydney)
- **Safety Compliance:** Zero AWS deployments (`sam deploy` not run during this audit), zero AWS resource mutations, zero commits/pushes executed, zero secrets or 12-digit AWS Account IDs printed.

---

## 1. Executive Summary

A full end-to-end inspection and remediation pass was executed across `.github/workflows/`, `backend/`, `frontend/`, `infra/`, `tests/`, and `docs/`, preserving existing uncommitted edits (`README.md`, `LICENSE`, `docs/data-sources.md`, `infra/IMPLEMENTATION_PLAN.md`, `infra/samconfig.toml.example`).

- **Confirmed Issues Tracked:** `31` concrete issues (across P0–P3 + documented infrastructure/operational items)
- **Fixed & Verified Locally:** `24` (covering CI exit code 5, P0 production in-memory & secret-logging guards, P1 ingestor race/lease/core-math bugs, P1 Dashboard `slice(0, 12)` + unbounded concurrency, `ComparisonColumn` `CAUTION` winner badge, Admin auth/session bugs, chart `connectNulls` + PM10-only bugs, stale async UI cross-wiring, ErrorBoundary, a11y/security fixes, OpenAPI/docs sync, and regression tests)
- **Resolved Without Code Change / Accepted Limitation:** `2` (Amplify Gen 3 unknown-path `404` Option A signed off by Phani; Playwright sandbox cross-origin log limitation)
- **Remaining / Follow-Up / User-Decision Items:** `5` (non-blocking infra hardening choices, `geoVersion` separation, live deployment/commit approvals, Demo Video URL, stray `tatus --short` cleanup, and minor LOW polish items listed in Section 9)
- **Release-Readiness Assessment:** **READY FOR COMMIT/PR REVIEW & CONTROLLED `ap-southeast-2` DEPLOY APPROVAL** (locally all backend, frontend, dependency, OpenAPI, and SAM checks pass; live AWS currently serves PR #22 `c2032ea`, **not** these uncommitted local fixes yet).

---

## 2. Prioritized Issue Register

| ID | Priority | Description | Root Cause | Files Changed | Fix Applied | Regression Test | Status |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| `BE-001` | **P0** | Unset `USE_INMEMORY_REPO` silently enabled empty in-memory store even inside Lambda/prod | Default `"true"` with no Lambda/`DYNAMODB_TABLE` check | `backend/api/deps.py` | Default `false` when `AWS_LAMBDA_FUNCTION_NAME` or `DYNAMODB_TABLE` is set; raise `RuntimeError` if explicitly enabled in Lambda; ignore `ADMIN_API_KEY` env override inside Lambda | `tests/test_audit_regressions.py::test_use_inmemory_repo_production_guards`, `test_admin_key_ignores_env_override_in_lambda` | **PASS** |
| `BE-002` | **P0** | `logger.exception` leaked full exception messages/tracebacks on HTTP 500; unhandled 500s omitted CORS headers | `exc_info=True` implicit in `logger.exception`; Starlette `ServerErrorMiddleware` sits outside `CORSMiddleware` | `backend/api/main.py` | Switched to `logger.error` (type name only), added `BotoCoreError`/`ClientError` -> sanitized `503 DATABASE_UNAVAILABLE`, and attached CORS headers for allowed origins on 500/503 responses | `tests/test_audit_regressions.py::test_unhandled_500_hides_secret_from_logs_and_sets_cors`, `test_dynamodb_client_error_returns_sanitized_503` | **PASS** |
| `CI-001` | **P1** | Backend CI allowed pytest exit code `5` (no tests collected) to pass | Shell wrapper explicitly returned `0` on `$status -eq 5` | `.github/workflows/ci.yml` | Removed exit-code-5 bypass; runs `python -m pytest -v` directly | Inspected workflow diff | **PASS** |
| `FE-001` | **P1** | `DashboardPage` truncated forecast fetching to first `12` grounds while rendering all; `useGroundWindowsMap` fired unbounded parallel requests | `filteredGrounds.slice(0, 12)` in `DashboardPage.tsx:57` + `Promise.all(ids.map(...))` | `frontend/src/pages/DashboardPage.tsx`, `frontend/src/hooks/useGroundWindowsMap.ts` | Removed `.slice(0, 12)`; implemented `runWithConcurrency` (`MAX_WINDOWS_CONCURRENCY = 4`) worker pool with per-ground fault isolation | `frontend/scripts/regressions.test.ts` (18 grounds, `maxInFlight <= 4`, fault isolation + source check) | **PASS** |
| `FE-002` | **P1** | `ComparisonColumn` showed green `"More Favourable"` winner badge during `CAUTION` verdicts | Did not inspect comparison `verdict` prop | `frontend/src/components/comparison/ComparisonColumn.tsx`, `frontend/src/pages/ComparisonPage.tsx` | Passed `verdict` prop; renders `"More Favourable"` only when `verdict !== "CAUTION"` and amber `"Leading (Caution)"` when `verdict === "CAUTION"` | `frontend/scripts/regressions.test.ts` | **PASS** |
| `FE-003` | **P1** | Admin auth/session bugs: stale `remember` checkbox re-persisted cleared key; duplicated magic storage key; non-auth errors fell back to `"locked"`; 401/403 from ground CRUD left stale session | Unsynced `useState(rememberInTab)`; inline `sessionStorage.removeItem`; missing `"error"` status and `onAuthRejected` callback | `frontend/src/components/admin/AdminAuthBar.tsx`, `frontend/src/pages/AdminPage.tsx`, `frontend/src/components/admin/GroundCrudPanel.tsx` | Synced `remember` via `useEffect`; cleared key via `session.clearSessionKey()`; added `"error"` auth status; wired `onAuthRejected` from `AdminPage` to `GroundCrudPanel` | `tsc`, `eslint`, `vite build` | **PASS** |
| `FE-004` | **P1** | Stale async stations/windows/charts displayed under newly selected ground while loading | `useApiResource` preserves previous `data` during refetch; pages didn't guard on `loading` + matching ID | `frontend/src/pages/MapPage.tsx`, `frontend/src/pages/RecommendationPage.tsx`, `frontend/src/pages/AnalyticsPage.tsx` | Gated stations on `!loading && data.groundId === selectedGroundId`, gated recommendation windows/slot/notice on matching `primaryGroundId` & `slotLengthHrs`, showed `LoadingCard` on ground/window switch in Analytics | `tsc`, `eslint`, `vite build` | **PASS** |
| `FE-005` | **P1** | Comparison UX bugs: couldn't clear all selections; `Refresh` skipped windows; `.slice(0, 4)` ran before filtering invalid IDs; `RecommendationPage` dropped simulation params on back-link & banner | `useEffect` re-seeded defaults whenever `rawSelectedIds.length === 0`; missing `windowsRefreshKey`; wrong slice order; hardcoded back-link | `frontend/src/pages/ComparisonPage.tsx`, `frontend/src/pages/RecommendationPage.tsx` | Tracked initial seeding via `useRef`, added `windowsRefreshKey`, filtered valid IDs **before** slicing to 4 (with truncation notice), preserved `ageOffsetMins` + `staleStationIds` via `URLSearchParams` & `localSimFallback` | `tsc`, `eslint`, `vite build` | **PASS** |
| `BE-003` | **P1** | `NEARBY#*` overwrite race wiped active links on partial ingestion failure | Sort key lacked `generation`, overwriting active rows before `BINDINGS#CURRENT` flipped | `backend/ingestor/handler.py`, `backend/adapters/dynamodb_repo.py` | Writes `NEARBY#{generation}#{distance:06.2f}#{sid}`; `_links()` reads generation-scoped keys first with fallback to legacy keys for zero-downtime rollout | `tests/test_audit_regressions.py::test_ingestor_lease_is_50s_and_partial_nearby_does_not_wipe_links` | **PASS** |
| `BE-004` | **P1** | `_beats()` asymmetry allowed meaningfully dirtier ground (`25`) to beat cleaner ground (`20`) at low PM2.5 | `similar` only checked absolute `< 10`, ignoring `15%` relative rule in `_is_lower` | `backend/core/recommendations.py` | Set `similar = not _is_lower(ground, other) and not _is_lower(other, ground)` | `tests/test_audit_regressions.py::test_beats_does_not_award_dirtier_ground_at_low_pm25` | **PASS** |
| `BE-005` | **P1** | `weighted_pm25()` doubled PM2.5 if duplicate `stationId` entries passed | Dict overwrote `weights[id]` while summing `total` twice | `backend/core/confidence.py` | Raises `ValueError` on duplicate `stationId` | `tests/test_audit_regressions.py::test_weighted_pm25_rejects_duplicate_station_ids` | **PASS** |
| `BE-006` | **P1** | `70s` ingestion lease skipped every second invocation on a 1-minute schedule | `epoch + 70` > 60s cadence | `backend/ingestor/handler.py` | Changed `leaseUntil` to `epoch + 50` | `tests/test_audit_regressions.py::test_ingestor_lease_is_50s_and_partial_nearby_does_not_wipe_links` | **PASS** |
| `BE-007` | **P2** | Validation gaps: empty `PUT {}`, `1`-char/`\n` `groundIds`, unbounded `staleStationIds`, `windowStartUtc` `OverflowError` (500), wildcard origins (`https://*.example.com`) | Missing model/query validators & try/except | `backend/api/schemas.py`, `backend/api/main.py`, `backend/api/deps.py` | Added `@model_validator` on `GroundUpdateRequest`, `\Z` + length check on `_parse_ground_ids`, `_parse_stale_station_ids` caps (`512` chars / `20` IDs), `OverflowError` -> `422`, rejected `*` in any origin and removed silent Lambda `localhost` fallback | `tests/test_audit_regressions.py::test_validation_guards_...`, `test_allowed_origins_...` | **PASS** |
| `BE-008` | **P2** | DynamoDB repo bugs: hardcoded `ap-southeast-2`, TTL-before-`Limit` query storm, `openaq_alt` prefix collision, future rows starving `historic` `_latest()`, `windowStartUtc` flipping `INSUFFICIENT` to `CAUTION`, missing `history` clock-drift bound, missing snapshot TTL | Multiple repo query/merge gaps | `backend/adapters/dynamodb_repo.py` | Used `get_aws_region()`, over-fetched `max(25, limit * 2)`, filtered exact `(stationId, provider, observedAtUtc)`, passed `now` + bounded upper SK on `historic` & `history`, preserved `INSUFFICIENT` with `windowStartUtc`, added 30-day `ttl` on `SNAPSHOT#LATEST` | `tests/test_audit_regressions.py::test_dynamodb_repo_...` | **PASS** |
| `BE-009` | **P2** | Upstream client & ingestor resilience: missing JSON type checks, no retry on transient 502/503/504, ignored rate-limit headers, hardcoded `AWS_REGION`, non-dict `datetime` `AttributeError`, malformed `sensorMapUpdatedAtUtc`, overwriting non-empty `sensorMap` with `{}`, station loop aborting on single station error, missing `utc_offset_seconds` accepted | Missing guards & error isolation | `backend/adapters/openaq_client.py`, `backend/adapters/open_meteo_client.py`, `backend/ingestor/pipeline.py`, `backend/ingestor/handler.py` | Validated dict/list payloads (`TypeError`), added 1 bounded retry (`0.3s`) on transient errors/502–504 (never retrying 429/4xx), logged `Retry-After`/`x-ratelimit-*` safely, guarded `datetime` & cache timestamp, skipped redundant `META` writes, preserved existing `sensorMap`, isolated per-station non-429 errors, required `utc_offset_seconds == 0` | `tests/test_audit_regressions.py::test_upstream_clients_...`, `test_pipeline_guards_...` | **PASS** |
| `BE-010` | **P2** | `windows.py` CPCB band computed from unrounded mean (`30.49` displayed `30.5` with `Good`) | Passed raw `mean` to `pm25_band` while rounding display to 1 decimal | `backend/core/windows.py` | Computed `pm25_band(round(mean, 1))` | `tests/test_audit_regressions.py::test_windows_band_matches_rounded_mean_pm25` | **PASS** |
| `CI-002` | **P2** | Frontend CI skipped `npm run lint` and frontend tests; dead `detect` step remained | Old scaffold | `.github/workflows/ci.yml`, `frontend/package.json`, `frontend/scripts/run-tests.mjs`, `frontend/scripts/regressions.test.ts` | Added zero-dependency `esbuild` + `node --test` suite (`npm test`), enabled `npm run lint` in CI, removed dead `detect` step, added `IngestorFunction` `.so` & `.env` absence checks | `npm test` (`7/7` pass), CI YAML reviewed | **PASS** |
| `FE-006` | **P2** | Charts interpolated straight across missing hours (`connectNulls`); PM10-only multi-station view rendered blank axes; raw ISO keys split duplicate ticks; unsorted forecast hours | `connectNulls` enabled; `stations` included PM10-only series; string map key | `frontend/src/components/charts/HistoryTrendChart.tsx`, `frontend/src/components/charts/ForecastWindowChart.tsx` | Removed `connectNulls`, filtered `"ALL"` series to finite PM2.5 stations with honest notice when empty, keyed rows by epoch ms, sorted forecast hours, used `windows.sourceType` | `frontend/scripts/regressions.test.ts`, `vite build` | **PASS** |
| `FE-007` | **P2** | `api.ts` lacked fetch timeout, `/v1` suffix guard, scheme validation, and case-insensitive `+json` check; `format.ts` rounded `-5.4m` to `"Just now"` and omitted cross-midnight end date | Missing timeout/URL/header checks & premature rounding | `frontend/src/lib/api.ts`, `frontend/src/lib/format.ts`, `frontend/src/hooks/useApiResource.ts` | Added 15s `AbortController` timeout, `/v1` strip + http(s) check, case-insensitive `application/json`/`+json` check, broader `AbortError` check, raw `< -5` future check, cross-midnight IST end date, rejected negative PM2.5 | `frontend/scripts/regressions.test.ts` | **PASS** |
| `FE-008` | **P2** | `GroundCrudPanel` rejected valid `(0, 1)` radii (`min={1}`), lacked `minLength`/`maxLength`, lacked deactivate confirm, omitted `requestId` on delete errors | Client/server schema drift | `frontend/src/components/admin/GroundCrudPanel.tsx` | Set `min={0.1}`, matched backend min/max lengths, added `window.confirm` on deactivate, included `requestId` on delete errors | `tsc`, `eslint`, `vite build` | **PASS** |
| `FE-009` | **P2** | No React ErrorBoundary; OSM attribution lacked `target="_blank" rel="noopener noreferrer"`; missing `scope="col"`, `aria-pressed`, `role="progressbar"`; `LandingPage` fetched when unconfigured; hardcoded `model_forecast` badge on empty states; `copy-spa-routes.mjs` relied on `cwd` | Missing guards/attributes | `App.tsx`, `CampusAirMap.tsx`, `GroundCard.tsx`, `GroundFilters.tsx`, `FactorBreakdownBars.tsx`, `IngestionRunsTable.tsx`, `StationWeightsTable.tsx`, `MapPage.tsx`, `AnalyticsPage.tsx`, `SystemHealthPanel.tsx`, `LandingPage.tsx`, `useGrounds.ts`, `copy-spa-routes.mjs` | Added `AppErrorBoundary`, safe link attrs, table `scope="col"`, progressbar ARIA attrs, `aria-pressed`, mobile `w-full min-w-0 max-w-full` select sizing, `LandingPage` `{ enabled: configured }`, honest `sourceType` badges, `inmemory` `"N/A"` text, `import.meta.url`-relative `dist/` path | `npm test` (`copy-spa-routes` parity check), `eslint`, `tsc`, `vite build` | **PASS** |
| `INFRA-001` | **P2** | Root `.samignore` ignored by `CodeUri: ../backend` (`scripts/` and `requirements-dev.txt` packaged inside Lambda builds) | `.samignore` placed outside `CodeUri` | `backend/.samignore` | Added `backend/.samignore` excluding `scripts/`, `requirements-dev.txt`, `.env*`, caches (keeping `backend/api/`). **Observed limitation:** `sam build` `PythonPipBuilder:CopySource` still copies `scripts/` & `requirements-dev.txt` (used by `sam package`); no `.env` packaged | Inspected `.aws-sam/build/` | **PARTIAL** (`.env` absent; `sam build` CopySource behavior documented) |
| `DOC-001` | **P3** | Stale test counts (`114`/`121`), stale commit SHAs (`46cb3f6`/`d7c89a0`), inaccurate DynamoDB SK/TTL & `POST/PUT /v1/grounds` summaries, stale OpenAQ 401 wording, missing root MIT `LICENSE` | Rapid multi-PR development prior to audit | `README.md`, `LICENSE`, `docs/openapi.yaml`, `docs/data-sources.md`, `docs/testing-report.md`, `infra/IMPLEMENTATION_PLAN.md`, `infra/samconfig.toml.example`, `backend/api/main.py` | Re-exported `docs/openapi.yaml` (`409` + accurate POST/PUT summaries), synced all test counts (`134` backend + `7` frontend), DynamoDB SK patterns/TTLs, `50s` lease, `c2032ea` + local audit status, verified `MIT` `LICENSE` (previously approved by Release Lead) | `export_openapi.py --check`, `git diff --check`, `tomllib` parse | **PASS** |
| `DOC-002` | **P3** | `docs/ai-tools-used.md` had placeholders prior to PR #22 | Awaiting confirmations | `docs/ai-tools-used.md` (PR #22 `c2032ea`), `README.md` | All `4 / 4` rows populated verbatim & synced between `docs/ai-tools-used.md` and `README.md` | Verified against PR #22 & `README.md` | **PASS** |
| `OPS-001` | **P2** | Amplify Gen 3 unknown unmapped URLs (e.g. `/does-not-exist`) return Amplify CDN `404` | Console monorepo builds (`RootDirectory: frontend`) ignore `frontend/amplify.jsonc` `spa_fallback` | Documented in `README.md`, `infra/IMPLEMENTATION_PLAN.md` | All `15` declared routes return HTTP `200` via `copy-spa-routes.mjs`; Phani signed off **Option A** (leave `frontend/` unchanged and document honestly) | `copy-spa-routes` test + live Stage 1 check | **RESOLVED (No Code Change)** |
| `QA-001` | **P3** | Playwright sandbox hid cross-origin API request logs in Stage 1 browser audit | Sandbox environment limitation | None | Not an application defect | Documented in audit | **RESOLVED (No Code Change)** |
| `INFRA-002` | **P2** | `ClearAirTable` omits explicit `SSESpecification`, `PITR`, `DeletionPolicy`; `ScheduleV2` has no SQS DLQ; `AllowedOrigins` cannot reject `*` via CloudFormation `CommaDelimitedList` | Intentional free-tier minimalism / CloudFormation constraint | Not changed (no AWS mutation authorized) | Documented in Section 8 & 9 as controlled infrastructure decisions | Template lint passed | **OPEN (User Decision)** |
| `BE-011` | **P2** | `update_ground()` bumps `updatedAtUtc` on cosmetic/empty edits, invalidating bindings/forecasts/snapshots; non-monitor OpenAQ stations lack `isVerified` | Schema design (`_version` tied to `updatedAtUtc`); OpenAQ v3 lacks `isVerified` | Not changed (avoid breaking live DynamoDB items) | Empty `{}` rejected (`BE-007`); `geoVersion` separation & `isVerified` rule documented as coordinated future migration | Verified in audit | **OPEN (Follow-Up)** |
| `BE-012` | **P3** | Minor edge-case polish: soft-deleted grounds readable on single-ground routes; `get_ground_stations` echoes requested `radiusKm` when clamped to `maxRadiusKm`; `disagreementFlag` vs `-5.0` caution threshold; `normalize_station` conflict-only drop; `_merge_observations` late pollutant from conflicting poll; direct-call `bool`/`-1` guards in `core/`; `smoke_openaq.py` hardcoded station; unused `normalize_unit` & `Card.tsx` / `assets/logo.svg` | Low-severity / non-blocking | Not changed (minimal blast radius before deadline) | Logged transparently in Section 9 | N/A | **OPEN (LOW)** |
| `FE-010` | **P3** | Minor frontend polish: `sessionStorage` XSS exposure trade-off (inherent to browser-held API key), no CSP header in repo, `GroundComparisonChart` mobile `YAxis width={126}`, badge `whitespace-nowrap`, `CampusAirMap` `fitBounds` on toggle / raw `freshnessTier` in popup, no `React.lazy` splitting, unit casing (`µg/m³` vs backend `ug/m3` in prose) | Low-severity / non-blocking design trade-offs | Not changed (avoid redesign before deadline) | Logged transparently in Section 9 | N/A | **OPEN (LOW)** |
| `OPS-002` | **P3** | Unrelated stray untracked file `"tatus --short"` (`13560` bytes) at repo root; Demo Video YouTube URL pending upload; local fixes not yet committed/pushed or deployed to AWS | Terminal paste typo / pre-submission tasks | Left untouched | Flagged for explicit Release Lead cleanup/approval | `git status --short` | **OPEN (User Action)** |

---

## 3. Files Changed

**45 modified files** (`1,255 insertions(+), 542 deletions(-)`):
- **CI/CD:** `.github/workflows/ci.yml`
- **Backend API:** `backend/api/deps.py`, `backend/api/main.py`, `backend/api/schemas.py`
- **Backend Core:** `backend/core/confidence.py`, `backend/core/recommendations.py`, `backend/core/windows.py`
- **Backend Adapters & Ingestor:** `backend/adapters/dynamodb_repo.py`, `backend/adapters/open_meteo_client.py`, `backend/adapters/openaq_client.py`, `backend/ingestor/handler.py`, `backend/ingestor/pipeline.py`
- **Frontend Config & Scripts:** `frontend/package.json`, `frontend/scripts/copy-spa-routes.mjs`
- **Frontend Core/Hooks/Pages/Components:** `frontend/src/App.tsx`, `frontend/src/lib/api.ts`, `frontend/src/lib/format.ts`, `frontend/src/hooks/useApiResource.ts`, `frontend/src/hooks/useGroundWindowsMap.ts`, `frontend/src/hooks/useGrounds.ts`, `frontend/src/pages/AdminPage.tsx`, `frontend/src/pages/AnalyticsPage.tsx`, `frontend/src/pages/ComparisonPage.tsx`, `frontend/src/pages/DashboardPage.tsx`, `frontend/src/pages/LandingPage.tsx`, `frontend/src/pages/MapPage.tsx`, `frontend/src/pages/RecommendationPage.tsx`, `frontend/src/components/admin/AdminAuthBar.tsx`, `frontend/src/components/admin/GroundCrudPanel.tsx`, `frontend/src/components/admin/IngestionRunsTable.tsx`, `frontend/src/components/admin/SystemHealthPanel.tsx`, `frontend/src/components/charts/ForecastWindowChart.tsx`, `frontend/src/components/charts/HistoryTrendChart.tsx`, `frontend/src/components/comparison/ComparisonColumn.tsx`, `frontend/src/components/comparison/FactorBreakdownBars.tsx`, `frontend/src/components/dashboard/GroundCard.tsx`, `frontend/src/components/dashboard/GroundFilters.tsx`, `frontend/src/components/maps/CampusAirMap.tsx`, `frontend/src/components/recommendation/StationWeightsTable.tsx`
- **Infra & Docs:** `infra/IMPLEMENTATION_PLAN.md`, `infra/samconfig.toml.example`, `README.md`, `docs/data-sources.md`, `docs/openapi.yaml`, `docs/testing-report.md`

**6 added files (intentional):**
- `LICENSE` (MIT License — approved earlier by Release Lead)
- `backend/.samignore` (`sam package` exclusions inside `CodeUri: ../backend`)
- `frontend/scripts/run-tests.mjs` (zero-dependency `esbuild` + `node --test` runner)
- `frontend/scripts/regressions.test.ts` (`7` frontend regression tests)
- `tests/test_audit_regressions.py` (`13` backend audit regression tests)
- `PROJECT_AUDIT_AND_FIX_REPORT.md` (this report)

**Deleted files:** `0` (temporary `frontend/src/__tests__/` moved to `frontend/scripts/regressions.test.ts`).

**Pre-existing unrelated untracked file (left untouched):** `"tatus --short"` (`13560` bytes).

---

## 4. Backend Verification

Executed in `.venv` (`Python 3.12.10`):

| Command | Result |
| :--- | :--- |
| `.venv\Scripts\python.exe -m ruff check backend tests` | `All checks passed!` (exit `0`) |
| `.venv\Scripts\python.exe -m pytest -q` | `134 passed, 2 warnings in 1.43s` (exit `0`) |
| `.venv\Scripts\python.exe backend\scripts\export_openapi.py --check` | `OpenAPI spec up to date: C:\VRSR\clear-air-window\docs\openapi.yaml` (exit `0`) |
| `.venv\Scripts\python.exe -m pip check` | `No broken requirements found.` (exit `0`) |

Non-blocking existing warnings (`2`):
1. `StarletteDeprecationWarning: Using httpx with starlette.testclient is deprecated; install httpx2 instead.` (`fastapi\testclient.py:1`)
2. `DeprecationWarning: There is no current event loop` (`mangum\adapter.py:65`)

---

## 5. Frontend Verification

Executed with Node `v20.19.5` inside `frontend/`:

| Command | Result |
| :--- | :--- |
| `npm test` (`node scripts/run-tests.mjs`) | `tests 7, pass 7, fail 0` (`382.199 ms`, exit `0`) |
| `npm run lint` (`eslint .`) | `0` errors, `0` warnings (exit `0`) |
| `npx --no-install tsc --noEmit` | `0` errors (exit `0`) |
| `npm run build` (`vite build && node scripts/copy-spa-routes.mjs`) | `✓ 2158 modules transformed.`, `✓ built in 20.87s`, `Copied SPA entry HTML for 14 routes + 404.html into dist/.` (exit `0`) |
| `npm audit --omit=dev` | `found 0 vulnerabilities` (exit `0`) |

---

## 6. Infrastructure Verification (Local Only — Zero Deployments)

| Check | Result |
| :--- | :--- |
| `sam validate --lint --template-file infra\template.yaml` | `C:\VRSR\clear-air-window\infra\template.yaml is a valid SAM Template` (exit `0`) |
| `sam build --template-file infra\template.yaml` | `Build Succeeded` (`37s`, exit `0`) |
| Artifact check (`ApiFunction` & `IngestorFunction`) | Both contain `backend/api/handler.py`, `backend/ingestor/handler.py`, `_pydantic_core.cpython-312-x86_64-linux-gnu.so`, updated `dynamodb_repo.py`, and **zero** `.env` files |
| `backend/.samignore` check | `sam build` `PythonPipBuilder:CopySource` still copied `backend/scripts/` and `backend/requirements-dev.txt` (used by `sam package`, not `CopySource`); safe functionally, minor extra bytes |
| `infra/samconfig.toml.example` TOML parse | Valid TOML (`ap-southeast-2`, `clear-air-window`) |

---

## 7. Security Findings

- **Secret scan (tracked files + git ignore check):** Zero real API keys, `AKIA...` keys, private keys, GitHub tokens, or 12-digit AWS Account IDs found across tracked files; `.env`, `samconfig.toml`, and `infra/samconfig.toml` are confirmed gitignored.
- **Mitigated in code:**
  - `BE-001`: Production Lambda cannot silently fall back to `InMemoryGroundStore` or use `ADMIN_API_KEY` env override.
  - `BE-002`: Unhandled 500s no longer attach raw exception tracebacks/messages to logs (`logger.error` logs type name only).
  - `BE-007`: Wildcard origin patterns (e.g. `https://*.example.com`) rejected; Lambda no longer silently falls back to `http://localhost:5173`; `staleStationIds` and `groundIds` strictly bounded.
  - `FE-003`: Cleared/rejected `X-Admin-Key` no longer persists via stale checkbox or rotation mid-session.
  - `FE-009`: External OSM attribution link now includes `target="_blank" rel="noopener noreferrer"`.
- **Known trade-offs / not changed:**
  - `sessionStorage` holds `X-Admin-Key` during an active tab session if the admin ticks *"Keep in this tab only"*; any same-origin XSS could read it. No CSP header is declared in `frontend/index.html` or `frontend/amplify.jsonc` (not verified if set in Amplify Console).
  - Python dependency vulnerability scanning tool (`pip-audit`) is not installed in `.venv` (`NOT VERIFIED`); `pip check` confirmed dependency integrity, and `npm audit --omit=dev` returned `0` vulnerabilities.

---

## 8. AWS Production Verification (`ap-southeast-2`)

**Important:** No AWS mutations or deployments were run during this audit. The live stack currently runs **PR #22 (`c2032ea`)** — **not** the new local post-audit fixes in this working tree.

- **Production Verified (read-only at `2026-12-19T07:29Z–07:32Z`):**
  - CloudFormation `clear-air-window`: `UPDATE_COMPLETE` (`2026-12-19T07:29:56.869000+00:00`).
  - `ApiFunction` & `IngestorFunction`: `Active` / `Successful`, `CodeSize: 22210983` (`2026-12-19T07:30:02+00:00`).
  - `GET https://8drgul00oh.execute-api.ap-southeast-2.amazonaws.com/v1/health`: HTTP `200`, `status: 'ok'`, `region: 'ap-southeast-2'`, `storageBackend: 'dynamodb'`, `dynamodbReachable: True`, `lastIngestUtc: '2026-12-19T07:28:46.121837Z'`.
  - `GET /v1/grounds`: HTTP `200` (`arun-jaitley-delhi`, `guru-nanak-chennai`, `chepauk-chennai`, `pathik-greater-noida`).
  - `GET /v1/recommendations?groundIds=<single>` (all 4 grounds individually): `verdict: 'CAUTION'`, `winnerGroundId: None`.
  - Amplify Hosting (Gen 3): `https://clear-air-window-axt9ih.amplify.app` (`15` declared routes return HTTP `200`).
- **Locally Verified Only (pending approved deploy):** All new fixes listed in Section 2 (`BE-001`–`BE-010`, `FE-001`–`FE-009`, `CI-001`–`CI-002`, `DOC-001`).
- **Not Verified:** Live `POST/PUT/DELETE` mutations, live provider `429`/`5xx` fault injection, CloudWatch cold-start trace review for the one-off timeout report, Python `pip-audit`, Amplify Console CSP headers, and color-contrast audit.

---

## 9. Remaining Issues & Required Decisions

1. **Commit/push & deploy approval (`OPS-002`):** Local fixes (45 modified + 6 new files) remain uncommitted and undeployed. Approve deleting stray `"tatus --short"` before staging.
2. **Demo Video & submission (`OPS-002`):** Record/upload the `< 3:00` YouTube video and replace the pending line in `README.md`.
3. **Optional `infra/template.yaml` hardening (`INFRA-002`):** Decide whether to add explicit `SSESpecification`, `DeletionPolicy: Retain`, SQS DLQ on `ScheduleV2`, and `AllowedPattern` tightening on SSM parameter names (requires separate AWS deploy approval).
4. **Coordinated future schema migration (`BE-011`):** Separate `geoVersion` from `updatedAtUtc` on `GroundItem`, and decide whether OpenAQ non-monitor stations should score `RELIABILITY_NON_REFERENCE` (`9.0`) vs `3.0`.
5. **Low-severity polish (`BE-012`, `FE-010`):** Minor edge-case guards, dead-file cleanup (`Card.tsx`, duplicate `assets/logo.svg`, unused `normalize_unit`), mobile chart Y-axis width, `React.lazy` splitting, and unit-casing harmonization (`µg/m³` vs `ug/m3` in backend prose).

---

## 10. Final Release Checklist

| Item | Status | Evidence |
| :--- | :--- | :--- |
| Backend lint (`ruff`) | **PASS** | `All checks passed!` |
| Backend tests (`pytest`) | **PASS** | `134 passed, 2 warnings in 1.43s` |
| OpenAPI contract sync | **PASS** | `export_openapi.py --check` exit `0` |
| Python dependency consistency (`pip check`) | **PASS** | `No broken requirements found.` |
| Python vulnerability scan (`pip-audit`) | **NOT VERIFIED** | Tool not installed in `.venv` |
| Frontend tests (`npm test`) | **PASS** | `7 passed, 0 failed` (`382.199 ms`) |
| Frontend lint (`eslint .`) | **PASS** | `0` errors, `0` warnings |
| Frontend TypeScript (`tsc --noEmit`) | **PASS** | `0` errors |
| Frontend production build (`npm run build`) | **PASS** | `✓ built in 20.87s` (`14` routes + `404.html`) |
| Frontend prod audit (`npm audit --omit=dev`) | **PASS** | `found 0 vulnerabilities` |
| CI workflow gates (no pytest exit-5 bypass) | **PASS** | `.github/workflows/ci.yml` updated & reviewed |
| SAM template lint & local build | **PASS** | `is a valid SAM Template`; `Build Succeeded` (`37s`) |
| Live `ap-southeast-2` API health & PR #22 fix | **PASS** | `/v1/health` `200`; all 4 single-ground verdicts `CAUTION` |
| Post-audit local fixes deployed to AWS | **BLOCKED** | Zero AWS deployments permitted during audit |
| Local remediation committed/pushed to GitHub | **BLOCKED** | Zero commits/pushes permitted without approval |
| Root `LICENSE` present locally | **PASS** | MIT `LICENSE` (pending push so GitHub link resolves) |
| AI tools disclosure complete (`4 / 4` rows) | **PASS** | Synced across `docs/ai-tools-used.md` and `README.md` |
| Demo video (`< 3:00` YouTube URL) | **BLOCKED** | Pending recording & upload |
| Color contrast & live empty/error UI checks | **NOT VERIFIED** | Pending manual/browser pass |
