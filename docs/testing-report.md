# Testing Report

**Owner:** Sahithi · **Last run:** 17 December 2026 · **Status:** local tests pass, including the ingestor; live API and website tests have not started.

## Result

| Check | Result |
| :--- | :--- |
| `python -m pytest` (whole repository) | 114 passed |
| Scoring and edge-case tests only, offline | 95 passed |
| Ingestor outage and duplicate tests, offline | 10 passed |
| `ruff check backend tests` | All checks passed |

Run on Windows 11 with Python 3.13. GitHub Actions runs the same checks on Python 3.12.

**Known local difference:** on Python 3.13, `export_openapi.py --check` reports `docs/openapi.yaml` as out of date. The only difference is the standard wording for error 422 ("Unprocessable Content" instead of "Unprocessable Entity"). Use Python 3.12 for this check.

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
- Practice slots start and finish between 5 AM and 9 PM IST and do not overlap. They are always `CAUTION`, because a forecast alone cannot score above 35.

## Known limitations

- An old nearby station can still outweigh a fresh one further away. At 1 km and 3 hours old, it has about 77% of the weight against a 15-minute-old station at 5 km.
- A station at 1 km, aged from 15 minutes to 4 hours 15 minutes, drops from 95 to 70 (MEDIUM), not to LOW. The comparison then names no winner only if the other ground scores at least 20 points more.

Both follow the current README rules. All scoring numbers are in `backend/core/config.py`.

## Still to test

- [ ] API results against the scoring code, as a permanent test
- [ ] Ingestor fixes: inactive stations, a newer PM10-only reading hiding PM2.5, and PM2.5 that arrives late
- [ ] Live API in `ap-southeast-2`
- [ ] Live Amplify website: simulator, empty and error states, contrast, mobile layout

## Run the tests

```powershell
pip install -r backend/requirements.txt -r backend/requirements-dev.txt
python -m pytest -v
ruff check backend tests
```
