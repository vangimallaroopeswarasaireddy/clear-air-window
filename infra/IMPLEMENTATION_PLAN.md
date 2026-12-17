# Clear Air Window — AWS Deployment Implementation Plan

## Locked deployment constraints

- **AWS Region:** `ap-southeast-2` (Asia Pacific — Sydney). Do not change it.
- **Pilot Metros:** **Chennai and Delhi-NCR (Both)**.
- Follow `AGENTS.md` cost and security guardrails (DynamoDB `5 RCU / 5 WCU`, HTTP API throttle `10/20`, `python3.12`, 7-day CloudWatch LogGroups, least-privilege IAM, SSM `SecureString` cold-start loading).
- Do not run `sam deploy`, create AWS resources, or run mutating/billable AWS CLI commands without explicit approval.
- Never commit credentials, API keys, `.env`, `samconfig.toml`, or the 12-digit AWS Account ID.

## Current implementation status (synced with `main` `d7c89a0`)

### Implemented on `main`
- **Core domain engine (`backend/core/`):** Pure-Python models, Haversine distance, freshness tiers, CPCB bands, decoupled confidence scoring, comparison verdicts, and forecast practice windows (`95` offline unit/edge-case tests passing).
- **FastAPI `/v1` API (`backend/api/`):** `main.py`, `deps.py`, `schemas.py`, `handler.py` (`Mangum`, `lifespan="off"`), constant-time `X-Admin-Key` auth, strict CORS, standard error envelope, OpenAPI export (`docs/openapi.yaml`), and `9` API contract tests passing.
- **Data adapters & ingestor (`backend/adapters/`, `backend/ingestor/`):** `openaq_client.py`, `open_meteo_client.py`, `dynamodb_repo.py` (`AirQualityRepository` + `get_dynamodb_repository()`), `pipeline.py` (aligned DTOs + 24h `sensorMap` cache), `handler.py` (`LOCK#INGESTION` lease + round-robin `CURSOR#GROUND`), `seed_grounds.py` (4 venues across Chennai & Delhi-NCR), and `10` offline ingestor outage/duplicate tests passing (`tests/test_ingestor_edge_cases.py`).
- **Infrastructure & CI (`infra/`, `.samignore`, `.github/workflows/ci.yml`):** `infra/template.yaml` (validated with `sam validate --lint`), `infra/samconfig.toml.example` (`ap-southeast-2`), `.samignore`, and CI checks for Ruff, Pytest, OpenAPI drift, conditional Frontend build, and SAM lint/build (`infra` job, no deploy).
- **Documentation & Hygiene (`README.md`, `.gitignore`):** Confirmed pilot metros (**Chennai & Delhi-NCR**), accurate repository layout, Windows `cmd.exe` + PowerShell Python `3.12` setup instructions, offline Edge-Case Matrix status (`114` total offline tests), and `.ruff_cache/` exclusion.
- **Frontend (`frontend/`):** Complete 8-screen React + TypeScript + Vite + Tailwind + Recharts + Leaflet SPA (`frontend/public/_redirects` included for Amplify).

### Remaining gaps before & after cloud release
- **P0 QA follow-up (Member 4 / Member 3):** Add permanent API-vs-core math cross-check tests, resolve remaining ingestor edge cases noted in `docs/testing-report.md` (inactive stations / newer PM10-only hiding PM2.5), and run live `ap-southeast-2` API & Amplify UI checks once deployed.
- **P3 Cloud deployment (requires explicit approval):**
  - Run `sam deploy` targeting `ap-southeast-2`.
  - Verify `GET <HttpApiUrl>/v1/health` (`dynamodbReachable: true`).
  - Seed grounds (`DYNAMODB_TABLE=ClearAirTable` + `backend/ingestor/seed_grounds.py --apply`), run initial `IngestorFunction` invocations (>70s apart due to `LOCK#INGESTION`), and verify `ScheduleV2` (`ENABLED`) + CloudWatch Logs.
  - Deploy `frontend/` to AWS Amplify Hosting with `VITE_API_BASE_URL`, then update `AllowedOrigins` in SAM and redeploy with approval.

## Approval gates

- **Gate M2-0 / M2-1 (Complete):** Workspace audit, FastAPI `/v1` API, OpenAPI export, and CI checks.
- **Gate M2-2 (Complete):** `infra/template.yaml`, `.samignore`, `infra/samconfig.toml.example`, local `sam validate --lint`, and `sam build`.
- **Gate M2-3 (Verified locally on `feat/aws-release-readiness` — paused before `sam deploy`):** Synced with `main` (`d7c89a0`), completed P1/P2 CI & doc updates, passed Ruff (`0` errors), Pytest (`114 passed`), OpenAPI check, `sam validate --lint`, and fresh `sam build` (`36.2 MB` per function with `x86_64` Linux `pydantic_core`). **Stopped before commit, push, PR, or `sam deploy`.**
- **Gate M2-4 (Pending explicit approval):** Live `ap-southeast-2` `sam deploy`, ground seeding, scheduled ingestion check, Amplify CORS lock, and final release audit.
