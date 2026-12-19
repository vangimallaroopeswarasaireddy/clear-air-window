# Clear Air Window — Data Sources

## 1. OpenAQ API (ground observations)

- API: v3, `https://api.openaq.org/v3`.
- Authentication: `X-API-Key`. Local development reads `OPENAQ_API_KEY`;
  Lambda reads the decrypted SSM SecureString at `/clear-air/openaq-api-key`.
  The client strips surrounding whitespace and rejects empty keys; no keys
  are stored in source code, logs or DynamoDB.
- Coverage: monitoring stations around the Chennai and Delhi-NCR pilot grounds;
  OpenAQ location discovery uses a radius of up to 25 km.
- Pollutants: PM2.5, PM10, NO2, SO2, CO and O3, where available.
- Sensor metadata is cached in `STATION#{id}/META` for up to 24 hours and
  refreshed when new sensor IDs appear.
- Polling is centralized in the scheduled Lambda, bounded to 12 OpenAQ calls
  per invocation with a 50-second ingestion lease (updated from 70 seconds in
  local audit fixes so 1-minute schedules are not skipped). HTTP 429 stops
  polling until a later run and logs rate-limit headers without secrets. No
  provider calls are made by public API requests.

Location discovery excludes locations whose `datetimeLast.utc` is over
24 hours old, with current evidence preferred over stale or unknown timestamps
when selecting at most four nearby non-mobile stations. Explicitly inactive
locations are skipped. This is a polling policy, not a scoring-rule change.

## 2. Open-Meteo Air Quality API (model forecast)

- Endpoint: `https://air-quality-api.open-meteo.com/v1/air-quality`.
- Authentication: no key for free non-commercial access; follow provider terms.
- Requests: three forecast days, hourly timestamps in UTC.
- Model metadata: `CAMS_GLOBAL`, approximately 45 km grid resolution.
- The pipeline retains up to 49 hourly records, including the current hour
  used for fallback. Model run time remains null when not supplied by the source.
- Forecasts use `model_forecast`; current model fallback uses `model_fallback`.
  Neither is a monitoring station reading or an official local AQI.

## 3. Normalization and evidence integrity

- Pollutant names are standardized to `pm25`, `pm10`, `no2`, `so2`, `co`, `o3`.
- Concentrations use `ug/m3`. Supported mass concentrations in mg/m3 are
  converted; unsupported mixing ratios, negative and non-finite values are rejected.
- `observedAtUtc` and `ingestedAtUtc` are preserved separately in UTC.
- Only measurements at the same station and exact observation timestamp are
  grouped. Missing values are not invented.
- Station metadata includes provider, owner, monitor/mobile flags, coordinates
  and sensor mapping.
- The repository selects current PM2.5 in preference to newer PM10-only records
  within the core freshness window; expired PM2.5 does not hide current PM10.
- When a missing pollutant later arrives for the same station and observation
  timestamp, the repository stores an append-only `#LATE#` supplement with
  its own ingestion timestamp. Exact duplicates are skipped; existing
  concentrations are not overwritten. Readers combine only matching station,
  provider and observation timestamps, reporting one history point and the time
  the combined evidence became available.

The OpenAQ latest endpoint is not a complete historical feed. Measurements
received by OpenAQ out of chronological order may not appear in its latest
response. The supplement handling applies only to readings actually returned
to the ingestor, not to an unobserved historical backfill.

## 4. Freshness tiers (core rules)

| Tier | Observation age in minutes |
|---|---:|
| VERY_FRESH | 0–30 |
| FRESH | >30–60 |
| AGING | >60–180 |
| STALE | >180–360 |
| EXPIRED | >360, or missing/unusable timestamp |

The core tolerates up to five minutes of future clock drift as age zero.
Timestamps further ahead are unusable. Confidence and freshness do not imply
medical safety.

## 5. DynamoDB and AWS integration

PR #8 is merged and deployed according to the release lead's Day-2 status
update (18 December 2026).

- Region: `ap-southeast-2` (Sydney).
- Storage: `ClearAirTable`, DynamoDB single-table PK/SK layout.
- Processing: Python 3.12 Lambda, scheduled via EventBridge; active grounds
  are selected in rotation to stay within the invocation budget.
- Ground records: `GROUND#LIST / GROUND#{id}`.
- Station metadata: `STATION#{id} / META`.
- Links: `GROUND#{id} / NEARBY#{generation}#{distKm:06.2f}#{stationId}` (2-day TTL;
  legacy keys without generation still read during transition), with a
  `BINDINGS#CURRENT` marker (2-day TTL).
- Observations: `STATION#{id} / OBS#{observedAtUtc}#{provider}`, 30-day TTL.
  Compatible append-only extension: `OBS#...#{provider}#LATE#{fields}`.
- Forecasts: `GROUND#{id} / FCST#{targetHourUtc}`, three-day TTL.
- Snapshots: `GROUND#{id} / SNAPSHOT#LATEST` (30-day TTL in local audit fixes).
- Ingestion logs & state: `SYSTEM#INGEST / RUN#...` (14-day TTL),
  `LOCK#INGESTION` (1-day TTL), and `CURSOR#GROUND`.
- Repository queries use partition/sort keys and explicit expiry filtering;
  no table Scan operations are used. The repository feeds the existing core
  scoring engine and API schemas.

Pilot grounds seeded (release lead's update): M. A. Chidambaram Stadium and
Guru Nanak College Ground in Chennai; Arun Jaitley Stadium and Shaheed Vijay
Singh Pathik Sports Complex in Delhi-NCR.

## 6. Verification and current limitations

Day-1 local test, 17 December 2026: 13 monitoring stations retrieved,
54 normalized observations and 59 future forecast hours. Of those station
observations, 38 were stale and 16 expired under the preliminary Day-1 rules.
These are historical test results, not current air quality.

Day-2 deployed status (reported by release lead): Open-Meteo wrote
49 forecast records and a `SNAPSHOT#LATEST` with `model_fallback`;
all four pilot grounds were seeded.

OpenAQ integration status (updated 19 December 2026): an earlier HTTP 401
on location discovery after reading the SSM key was resolved by updating
`/clear-air/openaq-api-key` (SSM SecureString version 5; local key check
returned HTTP 200). The whitespace-handling and ingestion edge-case fixes
above are merged on `main` (`c2032ea`, PR #22; originally landed in PR #14),
and scheduled `IngestorFunction` runs in `ap-southeast-2` (`rate(5 minutes)`)
have returned `200 OK`. Do not treat model fallback as a live station.

Not every station supplies each pollutant or fresh data. The model grid is
coarser than an individual ground. No source data is fabricated.

## 7. Local verification, and seeding

From the repository root, in the Python 3.12 virtual environment:

```powershell
python -m ruff check backend tests
python -m pytest -q
python backend/scripts/export_openapi.py --check
py -3.12 -m backend.ingestor.seed_grounds
```

The seed command defaults to dry run; the four grounds are already seeded.
Only the release lead should approve any subsequent writes or deployment.

## 8. References

- OpenAQ: https://openaq.org/
- OpenAQ documentation: https://docs.openaq.org/
- Location metadata: https://docs.openaq.org/resources/locations
- Latest measurements: https://docs.openaq.org/resources/latest
- Open-Meteo Air Quality: https://open-meteo.com/en/docs/air-quality-api
