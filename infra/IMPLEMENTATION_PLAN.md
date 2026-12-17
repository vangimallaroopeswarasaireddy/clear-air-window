# Clear Air Window — AWS Deployment Implementation Plan

## Locked deployment constraints

- AWS Region: `ap-southeast-2` (Asia Pacific — Sydney). Do not change it.
- Follow the repository's `AGENTS.md` cost and security guardrails.
- Do not run `sam deploy`, create AWS resources, or run mutating/billable AWS CLI commands without explicit approval.
- Never commit credentials, API keys, `.env`, or `samconfig.toml`.

## Verified repository gaps

The current `main` tree contains the FastAPI backend and tests, but does not contain:
- `infra/template.yaml` or SAM configuration.
- `backend/adapters/dynamodb_repo.py`.
- A frontend application directory.
- A scheduled ingestion implementation under `backend/ingestor/`.

The API dependency resolver currently raises `REPOSITORY_NOT_AVAILABLE` when `USE_INMEMORY_REPO=false`, because the DynamoDB adapter is absent. The README describes these components as if they already exist, so deployment instructions are ahead of the implementation.

## Proposed implementation steps

### Step 1 — AWS infrastructure plan and SAM template
Create `infra/template.yaml` targeting only `ap-southeast-2`:
- DynamoDB single table with provisioned 5 RCU / 5 WCU and TTL.
- FastAPI Lambda using Python 3.12 and Mangum.
- API Gateway HTTP API with restricted CORS and throttling.
- Explicit CloudWatch log groups with 7-day retention.
- Least-privilege IAM policies and SSM parameter-name environment variables.
- EventBridge schedule, initially selecting the supported schedule resource after template validation.
- Outputs for API URL and table name.

### Step 2 — DynamoDB repository adapter
Implement `backend/adapters/dynamodb_repo.py` to satisfy the existing `AirQualityRepository` protocol. Use partition-key queries and batch operations where appropriate; do not use table scans in user-facing API routes. Preserve TTL filtering and the existing domain/data-integrity rules.

### Step 3 — Scheduled ingestion
Implement the scheduled Lambda entrypoint and ingestion workflow. Read the OpenAQ key from SSM at cold start, poll centrally, respect provider rate limits, preserve observed and ingested timestamps, and write only real source data with attribution.

### Step 4 — Frontend and Amplify configuration
Confirm the frontend owner's implementation and integration contract before adding or changing files in `frontend/`. Configure its API base URL through build-time environment configuration without exposing secrets.

### Step 5 — Verification and deployment readiness
Run the repository's existing CI checks plus SAM lint/build and targeted adapter/ingestion tests. Record exact outputs in `walkthrough.md`. Do not deploy until credentials, budget guardrails, and the final resource plan are reviewed and you explicitly approve deployment.

## Approval gates

- Gate A: Approve the implementation sequence and AWS resource plan.
- Gate B: Approve infrastructure template and IAM policy review.
- Gate C: Approve DynamoDB adapter and ingestion integration.
- Gate D: Approve any AWS deployment or resource-creating command separately.
