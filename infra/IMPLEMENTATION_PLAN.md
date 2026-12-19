# Clear Air Window — AWS Deployment Implementation Plan

## Locked deployment constraints

- **AWS Region:** `ap-southeast-2` (Asia Pacific — Sydney). Do not change it.
- **Pilot Metros:** **Chennai and Delhi-NCR (Both)**.
- Follow `AGENTS.md` cost and security guardrails (DynamoDB `5 RCU / 5 WCU`, HTTP API throttle `10/20`, `python3.12`, 7-day CloudWatch LogGroups, least-privilege IAM, SSM `SecureString` cold-start loading).
- Do not run `sam deploy`, create AWS resources, or run mutating/billable AWS CLI commands without explicit approval.
- Never commit credentials, API keys, `.env`, `samconfig.toml`, or the 12-digit AWS Account ID.

## Current implementation status (synced with `main` `c2032ea`, PR #22 + local audit fixes)

### Implemented on `main` (`c2032ea`)
- **Core domain engine (`backend/core/`):** Pure-Python models, Haversine distance, freshness tiers, CPCB bands, decoupled confidence scoring, comparison verdicts (single-ground `CAUTION` fix in PR #22), and forecast practice windows (`102` core/edge-case tests passing).
- **FastAPI `/v1` API (`backend/api/`):** `main.py`, `deps.py`, `schemas.py`, `handler.py` (`Mangum`, `lifespan="off"`), constant-time `X-Admin-Key` auth, strict CORS, standard error envelope, OpenAPI export (`docs/openapi.yaml`), and `9` API contract tests passing.
- **Data adapters & ingestor (`backend/adapters/`, `backend/ingestor/`):** `openaq_client.py`, `open_meteo_client.py`, `dynamodb_repo.py`, `pipeline.py`, `handler.py` (`LOCK#INGESTION` lease + `CURSOR#GROUND`), `seed_grounds.py` (4 venues across Chennai & Delhi-NCR), and `10` offline ingestor outage/duplicate tests passing.
- **Infrastructure & CI (`infra/`, `.samignore`, `backend/.samignore`, `.github/workflows/ci.yml`):** `infra/template.yaml` (validated with `sam validate --lint`), `infra/samconfig.toml.example` (`ap-southeast-2`), and CI checks for Ruff, Pytest (fails on exit code 5), OpenAPI drift, Frontend (`lint`, `typecheck`, `test`, `build`), and SAM lint/build (`infra` job, no deploy).
- **Local audit fixes pending commit/push (not yet deployed to AWS):** Production `USE_INMEMORY_REPO` fail-closed guard, `logger.error` secret-safe 500s + CORS on 500/503, `50s` lease + generation-scoped `NEARBY#` keys, `_beats()` & `weighted_pm25()` fixes, `DashboardPage` full-list forecast fetch with `MAX_WINDOWS_CONCURRENCY=4`, `ComparisonColumn` `CAUTION` badge fix, `AdminAuthBar` / `AdminPage` / `GroundCrudPanel` fixes, chart `connectNulls` removal, `13` new backend + `7` new frontend regression tests (**`134` backend + `7` frontend tests passing**), MIT `LICENSE`, and updated `README.md` / `docs/data-sources.md` / `docs/testing-report.md`.
- **Frontend (`frontend/`):** `15`-route React + TypeScript + Vite + Tailwind + Recharts + Leaflet SPA using `frontend/amplify.jsonc` and `frontend/scripts/copy-spa-routes.mjs` (`14` static route HTMLs + `404.html`; `frontend/public/_redirects` is ignored on Amplify Gen 3 Console builds).

### Deployed in `ap-southeast-2` (at `c2032ea` / PR #22; no AWS changes during this audit)
- **CloudFormation stack `clear-air-window`:** `UPDATE_COMPLETE` at `2026-12-19T07:29:56Z` (`ApiFunction` & `IngestorFunction` updated to `CodeSize: 22210983` at `07:30:02Z`; `ClearAirTable` `5 RCU / 5 WCU`, TTL `ttl`; `ScheduleV2` `ENABLED` at `rate(5 minutes)`). Live `/v1/health` returned HTTP `200` (`dynamodbReachable: true`), and all `4` single-ground `/v1/recommendations` calls returned `verdict: "CAUTION"`, `winnerGroundId: null`. Use `<HttpApiUrl>` stack output rather than hardcoding an API Gateway URL in docs.
- **AWS Amplify Hosting (Gen 3):** `https://clear-air-window-axt9ih.amplify.app` (`RootDirectory: frontend`, deployment `mk22w1ybvr` recorded at `46cb3f6`, `SUCCEEDED`; all `15` declared routes return HTTP `200`).

### Status of Issues 1–7 & Remaining Audit Follow-Ups
- **Issue 1 (`README.md` & root `LICENSE`):** Fixed locally; pending commit/push and real YouTube Demo Video URL.
- **Issue 2 (`docs/ai-tools-used.md`):** All `4` rows populated in PR #22 (`c2032ea`) and mirrored in `README.md`.
- **Issue 3 (single-ground recommendation verdict):** Fixed in PR #22 (`c2032ea`) and verified live on all `4` grounds.
- **Issue 5 (Amplify Gen 3 unknown-URL `404`):** Resolved without code change (**Option A** signed off by Phani); caveat documented honestly in `README.md` and this plan.
- **Issue 6 (`docs/data-sources.md`):** Approved by Hasini and updated locally; pending commit/push.
- **Pending deployment approval:** Local post-audit backend/frontend fixes above are **not yet deployed**; see `PROJECT_AUDIT_AND_FIX_REPORT.md` for full remaining items (`DeletionPolicy`/`PITR`/DLQ choices, `geoVersion` separation, `tatus --short` cleanup).

## Approval gates

- **Gate M2-0 / M2-1 / M2-2 (Complete):** Audit, FastAPI `/v1` API, OpenAPI export, SAM template, and CI checks.
- **Gate M2-3 & PR #22 `ap-southeast-2` Release (Complete):** Live stack updated to `c2032ea` (`UPDATE_COMPLETE`, single-ground `CAUTION` verified live).
- **Gate M2-4 (Full End-to-End Audit Complete Locally — No AWS Changes):** All safely fixable code/CI/test/doc issues resolved locally (`134` backend + `7` frontend tests green, `sam validate --lint` + `sam build` green, `npm audit --omit=dev` `0` vulnerabilities). Any commit, push, or `sam deploy` requires separate explicit approval.
