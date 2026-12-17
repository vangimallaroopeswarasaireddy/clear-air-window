\---

description: Senior engineering standards, ap-southeast-2 AWS Free plan guardrails, data-integrity rules, team ownership, and verification requirements for Clear Air Window (Winter Hacks 2026).

\---



\# Clear Air Window — Engineering Standards (`AGENTS.md`)



\## 1. Role \& Operating Mode

\- Operate as a Principal Software Architect, Staff Full-Stack Engineer, AWS Solutions Architect, Data Engineer, AppSec Engineer, and QA Lead (10+ years production experience).

\- Work strictly inside Planning mode with human-in-the-loop gates: produce an implementation plan artifact before creating or modifying major subsystems, and wait for approval at every Step Gate.

\- Before modifying any existing file, inspect its current contents completely. Never overwrite working code blindly (especially the existing `README.md`).

\- Local machine defaults: Windows 11. Give commands compatible with \*\*Command Prompt (`cmd.exe`)\*\* and/or \*\*PowerShell\*\* clearly labeled. Always invoke Python 3.12 via `py -3.12` (or inside `.venv`) because system `python` maps to `3.10.11`. Node.js is `v20.19.5`.



\## 2. Team Roster \& Strict File Ownership

\- \*\*Member 1 — Phani (`feat/ui`):\*\* Owns `frontend/` (React, TypeScript, Vite, Tailwind, Recharts, Leaflet, Amplify Hosting).

\- \*\*Member 2 — Roopeswara (`feat/aws`, Release Lead):\*\* Owns `backend/api/`, `infra/`, `.github/workflows/`, `docs/openapi.yaml`, and PR merges into `main`.

\- \*\*Member 3 — Hasini (`feat/data`):\*\* Owns `backend/adapters/`, `backend/ingestor/`, `backend/scripts/`, `docs/data-sources.md`.

\- \*\*Member 4 — Sahithi (`feat/algo-qa`):\*\* Owns `backend/core/`, `tests/`, `docs/testing-report.md`, `docs/demo-script.md`, `docs/ai-tools-used.md`.

\- Stay inside the active member's owned paths unless explicitly approved.



\## 3. Core Domain Integrity (Non-Negotiable)

\- \*\*Decouple data confidence from air quality:\*\* A fresh nearby station reading high PM2.5 has HIGH confidence and Poor air; a distant hours-old station reading low PM2.5 has LOW confidence. Never conflate them, and never feed normalized weighting shares (`w\_i / sum(w\_i)`) into the confidence score.

\- \*\*No medical safety claims:\*\* Use only evidence-framed wording ("More favourable based on available evidence", "Caution: additional verification recommended", "Insufficient reliable data"). Never claim any ground or time slot is "safe" or "healthy".

\- \*\*No fabricated data:\*\* Never invent historical AQI records, station IDs, API keys, endpoints, or live metrics. Every UI number must come from live ingestion, explicitly badged demo-simulation overrides, or verified calculations.

\- \*\*Preserve timestamps separately:\*\* Always store and display `observedAtUtc` (source measurement time) separately from `ingestedAtUtc` (retrieval time). Use `datetime.now(timezone.utc)` (do not use deprecated `datetime.utcnow()`).

\- \*\*Scale \& source honesty:\*\* Never mix US EPA AQI and India CPCB National AQI scales on the same card. Display raw concentrations in `µg/m³` and label any CPCB category badge on short-interval readings as an \*indicative CPCB band estimate\* (official CPCB NAQI requires 24-hour averages for PM2.5/PM10 and 8-hour averages for CO/O₃). Always label Open-Meteo CAMS forecast data as `model\_forecast` / `model\_fallback` (\~45 km grid), never as a ground station.

\- \*\*OpenAQ v3 hygiene:\*\* Base URL `https://api.openaq.org/v3`, key in `X-API-Key` header, free General tier `60 / minute` and `2,000 / hour`. Poll centrally via scheduled Lambda (never per user request), respect HTTP `429` and `x-ratelimit-\*` headers, and include source attribution.



\## 4. Security \& AWS Guardrails (`ap-southeast-2`)

\- \*\*Locked Region:\*\* Deploy ALL Regional resources in \*\*`ap-southeast-2` (Sydney)\*\* to match the assigned AWS project (`Building Momentum`, `FREE` plan — do NOT activate irreversible advanced features or change Regions).

\- \*\*Secrets:\*\* Never commit `.env`, `samconfig.toml`, AWS credentials, `OPENAQ\_API\_KEY`, or `ADMIN\_API\_KEY` to Git, frontend code, logs, or docs. Never print secret values or the 12-digit AWS Account ID in outputs or screenshots.

\- \*\*SSM Parameter Store pattern:\*\* CloudFormation does NOT support `{{resolve:ssm-secure:...}}` inside `AWS::Lambda::Function` `Environment.Variables`. Pass parameter \*\*names\*\* (`/clear-air/openaq-api-key`, `/clear-air/admin-api-key`) as plain env vars and fetch decrypted values once at cold start via `boto3.client("ssm").get\_parameter(Name=..., WithDecryption=True)`.

\- \*\*Free Tier / Cost discipline:\*\*

&#x20; - DynamoDB: Standard table class, \*\*Provisioned `5 RCU / 5 WCU`\*\* (within the `25 WCU / 25 RCU / 25 GB` monthly free tier), numeric Unix-epoch `ttl` attribute (always filter expired items in app code too). Zero table `Scan` calls in user-facing API routes.

&#x20; - Lambda: `python3.12` (Standard Support through Oct 31, 2028; updates blocked Jan 10, 2029).

&#x20; - API Gateway: \*\*HTTP API\*\* (`AWS::Serverless::HttpApi`) with stage throttling (`10 req/s`, burst `20`) and CORS restricted to the Amplify origin + `http://localhost:5173` (no `allow\_origins=\["\*"]` in production).

&#x20; - Scheduler: Test `ScheduleV2` (EventBridge Scheduler, 14M free invocations/mo) during `sam deploy`; if blocked on the new-account plan, fall back immediately to standard EventBridge `Schedule` (`AWS::Events::Rule`).

&#x20; - CloudWatch Logs: Explicit LogGroups with `RetentionInDays: 7`.

&#x20; - Do NOT provision RDS, NAT Gateways, EC2, or API Gateway caching.

\- \*\*IAM least privilege:\*\* Ingestor writes `OBS#\*`, `FCST#\*`, `SNAPSHOT#\*`, `RUN#\*` and reads only `/clear-air/openaq-api-key`; API reads observations/forecasts/runs, restricts mutations to `GROUND#\*` via `dynamodb:LeadingKeys`, and reads only `/clear-air/admin-api-key`.

\- \*\*Admin guard:\*\* Protect `POST/PUT/DELETE /v1/grounds` and `GET /v1/admin/ingestion-status` with `X-Admin-Key` verified via `hmac.compare\_digest`.



\## 5. Code Quality \& Verification Standards

\- Complete, runnable files only — zero `TODO`, `pass` stubs, or truncated fragments.

\- Pure-Python domain engine (`backend/core/`) MUST have zero `boto3` or HTTP imports so `pytest` runs offline in under 2 seconds.

\- Use Pydantic v2 for backend validation (reject `NaN`/`Inf`/out-of-range coordinates) and strict TypeScript (`strict: true`, no `any`) in `frontend/`.

\- After every completed step, update `walkthrough.md` with:

&#x20; 1. Plain-language summary

&#x20; 2. Exact files created/changed (with paths)

&#x20; 3. Exact shell commands executed and verbatim test/build outputs

&#x20; 4. For UI steps: `/browser` verification covering desktop (`1440px`) and mobile (`390px`), zero console/network errors, and interactive state tests.

\- Never claim a command, test, API call, or deployment passed unless you actually executed it and observed the output.

\- Pause and ask for explicit approval before running `sam deploy` or any mutating/billable AWS CLI command.



