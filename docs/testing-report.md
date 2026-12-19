# Testing Report

**Owner:** Sahithi · **Last updated:** 19 December 2026 (post-audit local run on `fix/full-audit-remediation` + PR #23 live checks on `main` `c2032ea`) · **Status:** local backend (`134` passed) and frontend (`7` passed, lint/tsc/build green) pass, and the live API (PR #22 deployed at `2026-12-19T07:29:56Z`) and website work in `ap-southeast-2`, including phone layout and WCAG AA colour contrast.

## Result

| Check | Result |
| :--- | :--- |
| `.venv\Scripts\python.exe -m pytest -q` (whole repository) | **134 passed**, 2 warnings (`1.43s`) |
| Scoring and edge-case tests only, offline | 102 passed |
| Ingestor outage and duplicate tests, offline | 10 passed |
| API contract tests | 9 passed |
| Audit regression tests (`tests/test_audit_regressions.py`) | 13 passed |
| `ruff check backend tests` | All checks passed |
| `export_openapi.py --check` (Python 3.12) | OpenAPI spec up to date |
| Frontend `npm test` (`scripts/run-tests.mjs`) | **7 passed**, 0 failed |
| Frontend `npm run lint` / `npx tsc --noEmit` / `npm run build` | Passed (0 errors; 14 routes + `404.html`) |
| Frontend `npm audit --omit=dev` | `found 0 vulnerabilities` |

Post-audit run executed on Windows 11 with `.venv` Python `3.12.10` and Node `v20.19.5`. GitHub Actions runs Python `3.12` and Node `22`.

**Known local difference:** on Python 3.13, `export_openapi.py --check` reports `docs/openapi.yaml` as out of date. The only difference is the standard wording for error 422 ("Unprocessable Content" instead of "Unprocessable Entity"). Use Python 3.12 for this check.

## Live checks, 19 December 2026

Run between 12:45 and 1:10 PM IST against `main` at commit `c2032ea`. All requests were read-only.

| Check | Result |
| :--- | :--- |
| Phone (390 px) | Home, dashboard, comparison, map, analytics, recommendations, methodology and admin fit without sideways scrolling. The map's *Focus Ground* dropdown is fixed |
| Links | All 14 links on the home page open |
| Colour contrast | About 2,000 pieces of text on 10 pages meet WCAG AA (4.5:1, or 3:1 for large text) |
| Console | No errors on any page |
| Unknown ground in a link | The comparison, recommendation and map pages say the ground was not found or ignore it, and show a valid ground instead |
| Unknown page address | Amplify shows a plain "Not Found" page. The site's own links all work |
| API input checks | `radiusKm=999`, `radiusKm=nan`, a negative `ageOffsetMins`, a duplicate ground and five grounds are all rejected with 422 |
| Simulator | Station buttons, *+7 hrs* and *Reset Simulation* all work. The `SIMULATION ACTIVE` banner appears and disappears |
| Old stations (+7 hours) | Every station expires and the grounds use the model value, capped at 35 LOW |
| Old distant station | With Greater Noida's nearest station expired, it uses stations 11.6 km and more away: 69 MEDIUM |
| Stations offline for a week | Model value, 35 LOW, and a disclosure that the station reading is too old |
| Single-ground fix | Merged, but the live API still returned `MORE_FAVOURABLE` for one ground at 12:50 PM, because the backend had not been redeployed yet *(subsequently redeployed at `07:29:56Z`; all 4 single-ground calls verified returning `CAUTION` with `winnerGroundId: null` at `07:32Z`)* |

**Demo pair.** No single station changed the result for any pair of grounds, because each ground now has up to four nearby stations. Making all four of Greater Noida's stations 4 hours older changed it at 1 PM (81 to 40/100, *Caution*), but not at 1:15 PM (87 to 66/100, still preferred), because its readings had become more recent. Making them 7 hours older always expires them: Greater Noida falls to the model value at 35/100 and the result changes to *Caution*, with the message that its data is much weaker. The demo script uses this 7-hour version.

**Known display issue.** When a ground falls back to the model, its card shows *Very Fresh* and an observed time about 20 minutes ago. That time is the forecast hour, not a measurement. The score is still capped at 35.

## Live checks, 18 December 2026

Run at about 7:25 PM IST against `main` at commit `ab3da63`. All requests were read-only, and nothing was written to AWS.

### API (`ap-southeast-2`)

| Check | Result |
| :--- | :--- |
| `/v1/health` | `ok`, region `ap-southeast-2`, DynamoDB reachable |
| Grounds and scores | 4 grounds, all `ground_station` data from reference monitors 1.0 to 4.7 km away |
| API against the scoring code | Guru Nanak's PM2.5 recalculated by hand from its 4 stations: 38.8 µg/m³, same as the API |
| Forecast and history | 48 forecast hours with ranked slots; 34 real observations in the last 24 hours |
| Errors | Unknown ground 404, one ground in a comparison 422, `hours=999` 422, admin route without a key 401 |
| CORS | The Amplify site is allowed; another website is refused |
| Speed | Most requests 1 to 2 seconds. One request failed after 9 seconds, then worked 3 times in a row in about 1 second |

Readings were 85 to 175 minutes old, because OpenAQ publishes them about 1 to 2 hours after measurement. All four grounds therefore showed `AGING`, never `FRESH`.

### Website (Amplify)

| Check | Result |
| :--- | :--- |
| Pages | Home, dashboard, comparison, map, analytics, recommendations, methodology, admin and about all load |
| Console | No errors |
| Phone (390 px) | No sideways scrolling. Historical note: on `ab3da63`, the map *Focus Ground* dropdown was cut off on the right (fixed later in PR #20; not re-measured on `c2032ea` in this file). |
| Simulator | Clicking one station's button changes the result, and `SIMULATION ACTIVE — STORED DATA UNCHANGED` is shown |
| Wording | No page calls a ground or time slot safe or healthy |

### Ingestor fixes

Hasini's three fixes (inactive stations, a newer PM10-only reading hiding PM2.5, and PM2.5 that arrives late) were checked with the same made-up cases that showed the bugs, run against a local copy of DynamoDB. All three are fixed.

## Seven scoring examples

All factor values match within ±0.05.

| # | Scenario | Expected | Observed |
| :--- | :--- | :--- | :--- |
| V1 | 0.8 km, 15 min, all pollutants | 100 HIGH | 100 HIGH |
| V2 | 12 km, 240 min, PM2.5 and PM10 | 52 MEDIUM | 52 MEDIUM |
| V3 | 18 km, 300 min, PM2.5 only | 39 LOW | 39 LOW |
| V4 | 1.5 km, 420 min | Capped at 35 LOW | 35 LOW |
| V5 | Model fallback, 120 min | Capped at 35 LOW | 35 LOW |
| V6 | 40 and 110 µg/m³ at 1 km | Penalty -13.46, 82 HIGH | -13.46, 82 HIGH |
| V7 | Missing timestamp | Capped at 20 INSUFFICIENT | 20 INSUFFICIENT |

## Twelve edge cases

| # | Case | Observed | Status |
| :--- | :--- | :--- | :--- |
| 1 | Fresh nearby station | 100 HIGH, `ground_station` | Pass |
| 2 | Fresh distant station (18 km) | Proximity 9.63, freshness 35, distance shown | Pass |
| 3 | Old nearby station (420 min) | Freshness 0, 35 LOW | Pass |
| 4 | Old distant station | 39 LOW, does not beat the fresh ground | Pass |
| 5 | Missing PM2.5, or both PM values | PM10 only: no PM2.5 estimate. Both missing: 25 INSUFFICIENT | Pass |
| 6 | Missing or future timestamp | Freshness 0, 20 INSUFFICIENT | Pass |
| 7 | Provider outage | The other provider's data is still saved, the run is logged as `partial` or `failed`, and the earlier reading is shown with its real age | Pass |
| 8 | Duplicate observations | The exact duplicate is skipped, `duplicatesSkipped` goes up by 1, and the stored reading is unchanged | Pass |
| 9 | Invalid coordinates | Scoring code rejects them; the API returns 422 and stores nothing | Pass |
| 10 | No station within 50 km | Model fallback, 35 LOW | Pass |
| 11 | Conflicting fresh pair | Penalty -13.46, flag set | Pass |
| 12 | Different update times, same distance | The fresher station has over 75% of the weight | Pass |

Cases 7 and 8 run the real ingestor and database code against an in-memory table with made-up provider replies. They have not been run against live OpenAQ or AWS.

## Rules the README left open

- A timestamp more than 5 minutes in the future is treated as missing.
- Scores use the nearest station with a current PM2.5 reading. Older or incomplete stations are used only if there is nothing better.
- A ground can be named as better together with `CAUTION`, for example when its PM2.5 is lower but still Poor.
- If one ground has no usable data, no winner is named.
- A single selected ground is never `MORE_FAVOURABLE`, because nothing was compared. It gets `CAUTION`, or `INSUFFICIENT` if it has no reliable data.
- Practice slots start and finish between 5 AM and 9 PM IST and do not overlap. They are always `CAUTION`, because a forecast alone cannot score above 35.

## Known limitations

- An old nearby station can still outweigh a fresh one further away. At 1 km and 3 hours old, it has about 77% of the weight against a 15-minute-old station at 5 km.
- A station at 1 km, aged from 15 minutes to 4 hours 15 minutes, drops from 95 to 70 (MEDIUM), not to LOW. The comparison then names no winner only if the other ground scores at least 20 points more.

Both follow the current README rules. All scoring numbers are in `backend/core/config.py`.

## Still to test

- [ ] API results against the scoring code, as a permanent test
- [ ] Permanent tests for the three ingestor fixes
- [x] Live API in `ap-southeast-2`
- [x] Live Amplify website: pages, simulator, phone layout
- [x] Colour contrast, and the website's error states on the live site
- [x] Single-ground fix on the live API: all 4 grounds return `CAUTION` with no winner after the 07:29 UTC redeploy

## Run the tests

```powershell
pip install -r backend/requirements.txt -r backend/requirements-dev.txt
.venv\Scripts\python.exe -m pytest -v
.venv\Scripts\python.exe -m ruff check backend tests
cd frontend; npm test; npm run lint; npx tsc --noEmit; npm run build
```
