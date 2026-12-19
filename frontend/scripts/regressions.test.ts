import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import test from "node:test";
import {
  formatIstTimeRange,
  formatPm25,
  formatRelativeAge,
} from "../src/lib/format";
import {
  ApiClientError,
  createGround,
  getApiBaseUrl,
  getHealth,
  listGrounds,
  listGroundsPath,
  peekCachedPath,
} from "../src/lib/api";
import {
  getOrFetchCached,
  invalidateApiCache,
  peekApiCache,
} from "../src/lib/cache";
import {
  describeFreshnessBadge,
  describeObservationTimestamp,
  isFreshStationSnapshot,
} from "../src/lib/freshness";
import type { GroundSnapshotSummary } from "../src/types/api";
import {
  MAX_WINDOWS_CONCURRENCY,
  runWithConcurrency,
} from "../src/hooks/useGroundWindowsMap";

test("runWithConcurrency loads all >12 grounds with bounded concurrency and fault isolation", async () => {
  const groundIds = Array.from({ length: 18 }, (_, i) => `ground-${i + 1}`);
  const results = new Map<string, string>();
  let inFlight = 0;
  let maxInFlight = 0;

  await runWithConcurrency(groundIds, MAX_WINDOWS_CONCURRENCY, async (id) => {
    inFlight += 1;
    maxInFlight = Math.max(maxInFlight, inFlight);
    try {
      await new Promise((r) => setTimeout(r, 5));
      if (id === "ground-7") {
        throw new Error("Simulated single-ground failure");
      }
      results.set(id, "ok");
    } catch {
      results.set(id, "failed");
    } finally {
      inFlight -= 1;
    }
  });

  assert.equal(results.size, 18);
  assert.equal(results.get("ground-7"), "failed");
  assert.equal(results.get("ground-18"), "ok");
  assert.ok(
    maxInFlight <= MAX_WINDOWS_CONCURRENCY,
    `Expected maxInFlight <= ${MAX_WINDOWS_CONCURRENCY}, got ${maxInFlight}`,
  );
  assert.ok(maxInFlight >= 2, `Expected concurrent execution, got ${maxInFlight}`);
});

test("DashboardPage does not slice ground forecast IDs to 12", () => {
  const src = readFileSync(
    resolve(process.cwd(), "src/pages/DashboardPage.tsx"),
    "utf8",
  );
  assert.ok(
    !src.includes("filteredGrounds.slice(0, 12)"),
    "DashboardPage must fetch forecasts for all displayed filtered grounds",
  );
});

test("ComparisonColumn gates green More Favourable badge on verdict", () => {
  const src = readFileSync(
    resolve(process.cwd(), "src/components/comparison/ComparisonColumn.tsx"),
    "utf8",
  );
  assert.ok(src.includes('verdict === "CAUTION"'));
  assert.ok(src.includes("Leading (Caution)"));
});

test("HistoryTrendChart and ForecastWindowChart omit connectNulls", () => {
  const hist = readFileSync(
    resolve(process.cwd(), "src/components/charts/HistoryTrendChart.tsx"),
    "utf8",
  );
  const fcst = readFileSync(
    resolve(process.cwd(), "src/components/charts/ForecastWindowChart.tsx"),
    "utf8",
  );
  assert.ok(!hist.includes("connectNulls"));
  assert.ok(!fcst.includes("connectNulls"));
});

test("copy-spa-routes.mjs matches all non-root routes declared in App.tsx", () => {
  const appSrc = readFileSync(resolve(process.cwd(), "src/App.tsx"), "utf8");
  const scriptSrc = readFileSync(
    resolve(process.cwd(), "scripts/copy-spa-routes.mjs"),
    "utf8",
  );
  const appRoutes = Array.from(appSrc.matchAll(/<Route path="\/([^"*]+)"/g))
    .map((m) => m[1])
    .sort();
  const blockMatch = scriptSrc.match(/const spaRoutes = \[([\s\S]*?)\];/);
  assert.ok(blockMatch, "spaRoutes array not found");
  const scriptRoutes = Array.from(blockMatch[1].matchAll(/"([^"]+)"/g))
    .map((m) => m[1])
    .sort();
  assert.deepEqual(scriptRoutes, appRoutes);
});

test("format helpers handle -5.4m future boundary, midnight IST range, and invalid PM2.5", () => {
  const nowMs = Date.parse("2026-12-19T12:00:00Z");
  const future54 = "2026-12-19T12:05:24Z"; // -5.4 mins
  assert.equal(
    formatRelativeAge(future54, nowMs),
    "Timestamp in future (flagged)",
  );

  // 18:00 UTC -> 23:30 IST (19 Dec), 20:00 UTC -> 01:30 IST (20 Dec)
  const crossMidnight = formatIstTimeRange(
    "2026-12-19T18:00:00Z",
    "2026-12-19T20:00:00Z",
  );
  assert.ok(crossMidnight.includes("19 Dec"), crossMidnight);
  assert.ok(crossMidnight.includes("20 Dec"), crossMidnight);

  assert.equal(formatPm25(-1), "—");
  assert.equal(formatPm25(Number.NaN), "—");
  assert.equal(formatPm25(Number.POSITIVE_INFINITY), "—");
  assert.equal(formatPm25(42.34), "42.3 µg/m³");
});

test("api.ts strips /v1 suffix and parses case-insensitive +json error envelopes", async () => {
  assert.equal(getApiBaseUrl(), "http://127.0.0.1:8000");

  const origFetch = globalThis.fetch;
  try {
    globalThis.fetch = (async () =>
      new Response(
        JSON.stringify({
          error: {
            code: "VALIDATION_ERROR",
            message: "Bad request payload.",
            requestId: "req-123",
          },
        }),
        {
          status: 422,
          headers: { "Content-Type": "Application/Problem+JSON" },
        },
      )) as typeof fetch;

    await assert.rejects(
      () => getHealth(),
      (err: unknown) => {
        assert.ok(err instanceof ApiClientError);
        assert.equal(err.status, 422);
        assert.equal(err.code, "VALIDATION_ERROR");
        assert.equal(err.requestId, "req-123");
        return true;
      },
    );
  } finally {
    globalThis.fetch = origFetch;
  }
});

// ---------------------------------------------------------------------------
// CAW-001: Observation freshness & timestamp provenance (station vs model)
// ---------------------------------------------------------------------------

test("CAW-001: fresh and old physical station observations preserve station freshness tiers and labels", () => {
  const nowMs = Date.parse("2026-12-19T12:00:00Z");
  const freshObserved = "2026-12-19T11:48:00Z"; // 12 mins ago
  const oldObserved = "2026-12-19T07:30:00Z"; // 4h 30m ago
  const expiredObserved = "2026-12-19T03:00:00Z"; // 9h ago

  const freshBadge = describeFreshnessBadge(
    "VERY_FRESH",
    "ground_station",
    freshObserved,
  );
  assert.equal(freshBadge.kind, "station");
  assert.equal(freshBadge.label, "Very Fresh (≤30m)");
  assert.equal(freshBadge.isFreshStation, true);

  const freshTs = describeObservationTimestamp({
    sourceType: "ground_station",
    observedAtUtc: freshObserved,
    nowMs,
  });
  assert.equal(freshTs.timestampLabel, "Station Observed");
  assert.equal(freshTs.isMeasuredStation, true);
  assert.equal(freshTs.provenanceNote, null);
  assert.ok(freshTs.formattedTimestamp.includes("12 mins ago"));

  const staleBadge = describeFreshnessBadge(
    "STALE",
    "ground_station",
    oldObserved,
  );
  assert.equal(staleBadge.kind, "station");
  assert.equal(staleBadge.label, "Stale (3–6h)");
  assert.equal(staleBadge.isFreshStation, false);

  const staleTs = describeObservationTimestamp({
    sourceType: "ground_station",
    observedAtUtc: oldObserved,
    nowMs,
  });
  assert.equal(staleTs.timestampLabel, "Station Observed");
  assert.equal(staleTs.isMeasuredStation, true);
  assert.ok(staleTs.formattedTimestamp.includes("4h 30m ago"));

  const expiredBadge = describeFreshnessBadge(
    "EXPIRED",
    "ground_station",
    expiredObserved,
  );
  assert.equal(expiredBadge.kind, "station");
  assert.equal(expiredBadge.label, "Expired (>6h)");
  assert.equal(expiredBadge.isFreshStation, false);
});

test("CAW-001: model-only fallback is never labelled as a fresh station measurement or local observation", () => {
  const nowMs = Date.parse("2026-12-19T12:10:00Z");
  const modelValidHour = "2026-12-19T12:00:00Z";

  // Even when the backend computes VERY_FRESH from the current CAMS valid hour,
  // the UI must never label model_fallback as a fresh station observation.
  const badge = describeFreshnessBadge(
    "VERY_FRESH",
    "model_fallback",
    modelValidHour,
  );
  assert.equal(badge.kind, "model_fallback");
  assert.equal(badge.isFreshStation, false);
  assert.ok(badge.label.includes("Model Fallback"));
  assert.ok(!badge.label.includes("Very Fresh"));
  assert.ok(!badge.label.includes("≤30m"));

  const ts = describeObservationTimestamp({
    sourceType: "model_fallback",
    observedAtUtc: modelValidHour,
    lastReportedAgo: "10 mins ago",
    nowMs,
  });
  assert.equal(ts.timestampLabel, "Model Fallback Valid Hour");
  assert.equal(ts.isMeasuredStation, false);
  assert.ok(!ts.timestampLabel.includes("Observed"));
  assert.ok(!ts.formattedTimestamp.includes("10 mins ago"));
  assert.ok(ts.formattedTimestamp.includes("CAMS ~45 km model, not station"));
  assert.ok(ts.provenanceNote?.includes("forecast valid hour"));
});

test("CAW-001: model forecast or fallback with future valid timestamp renders as valid forecast hour without clock-error flag", () => {
  const nowMs = Date.parse("2026-12-19T12:00:00Z");
  const futureValidHour = "2026-12-19T14:00:00Z"; // +2 hours in future

  const fcstBadge = describeFreshnessBadge(
    "VERY_FRESH",
    "model_forecast",
    futureValidHour,
  );
  assert.equal(fcstBadge.kind, "model_forecast");
  assert.equal(fcstBadge.label, "Model Forecast (Not Station)");
  assert.equal(fcstBadge.isFreshStation, false);

  const fcstTs = describeObservationTimestamp({
    sourceType: "model_forecast",
    observedAtUtc: futureValidHour,
    nowMs,
  });
  assert.equal(fcstTs.timestampLabel, "Forecast Valid Hour");
  assert.equal(fcstTs.isMeasuredStation, false);
  assert.ok(fcstTs.formattedTimestamp.includes("IST"));
  assert.ok(!fcstTs.formattedTimestamp.includes("Timestamp in future"));
  assert.ok(!fcstTs.timestampLabel.includes("Observed"));

  const fallbackFutureTs = describeObservationTimestamp({
    sourceType: "model_fallback",
    observedAtUtc: futureValidHour,
    nowMs,
  });
  assert.equal(fallbackFutureTs.timestampLabel, "Model Fallback Valid Hour");
  assert.ok(!fallbackFutureTs.formattedTimestamp.includes("Timestamp in future"));
});

test("CAW-001: missing observation timestamps and unavailable sources display distinct non-fresh labels", () => {
  const missingStationBadge = describeFreshnessBadge(
    "EXPIRED",
    "ground_station",
    null,
  );
  assert.equal(missingStationBadge.kind, "missing_observation");
  assert.equal(missingStationBadge.label, "Missing Observation Time");
  assert.equal(missingStationBadge.isFreshStation, false);

  const missingStationTs = describeObservationTimestamp({
    sourceType: "ground_station",
    observedAtUtc: null,
  });
  assert.equal(missingStationTs.isMeasuredStation, false);
  assert.ok(
    missingStationTs.formattedTimestamp.includes("No observation timestamp"),
  );

  const unavailableBadge = describeFreshnessBadge(
    "EXPIRED",
    "unavailable",
    null,
  );
  assert.equal(unavailableBadge.kind, "unavailable");
  assert.equal(unavailableBadge.label, "No Station Observation");
  assert.equal(unavailableBadge.isFreshStation, false);

  const unavailableTs = describeObservationTimestamp({
    sourceType: "unavailable",
    observedAtUtc: null,
  });
  assert.equal(unavailableTs.isMeasuredStation, false);
  assert.ok(unavailableTs.formattedTimestamp.includes("Unavailable"));
});

test("CAW-001: mixed station and model snapshots count only genuine timestamped fresh stations", () => {
  const baseBand = {
    band: "Moderate",
    aqiRange: "101-200",
    scale: "INDIA_CPCB_INDICATIVE" as const,
    isIndicativeEstimate: true,
    disclaimer: "Indicative only.",
  };

  const mixedSnapshots: GroundSnapshotSummary[] = [
    {
      estimatedPm25: 55.2,
      units: "ug/m3",
      confidenceScore: 86,
      confidenceBand: "HIGH",
      freshnessTier: "VERY_FRESH",
      sourceType: "ground_station",
      verdict: "MORE_FAVOURABLE",
      verdictLabel: "More favourable based on available evidence",
      indicativeCpcbBand: baseBand,
      observedAtUtc: "2026-12-19T11:45:00Z",
      ingestedAtUtc: "2026-12-19T11:50:00Z",
      nearestStationDistanceKm: 1.8,
    },
    {
      estimatedPm25: 42.1,
      units: "ug/m3",
      confidenceScore: 40,
      confidenceBand: "LOW",
      freshnessTier: "VERY_FRESH",
      sourceType: "model_fallback",
      verdict: "CAUTION",
      verdictLabel: "Caution: additional verification recommended",
      indicativeCpcbBand: baseBand,
      observedAtUtc: "2026-12-19T12:00:00Z",
      ingestedAtUtc: "2026-12-19T11:55:00Z",
      nearestStationDistanceKm: null,
    },
    {
      estimatedPm25: 68.0,
      units: "ug/m3",
      confidenceScore: 55,
      confidenceBand: "MEDIUM",
      freshnessTier: "STALE",
      sourceType: "ground_station",
      verdict: "CAUTION",
      verdictLabel: "Caution: additional verification recommended",
      indicativeCpcbBand: baseBand,
      observedAtUtc: "2026-12-19T07:30:00Z",
      ingestedAtUtc: "2026-12-19T11:50:00Z",
      nearestStationDistanceKm: 4.5,
    },
    {
      estimatedPm25: 48.0,
      units: "ug/m3",
      confidenceScore: 25,
      confidenceBand: "INSUFFICIENT",
      freshnessTier: "VERY_FRESH",
      sourceType: "ground_station",
      verdict: "INSUFFICIENT",
      verdictLabel: "Insufficient reliable data",
      indicativeCpcbBand: baseBand,
      observedAtUtc: null,
      ingestedAtUtc: "2026-12-19T11:50:00Z",
      nearestStationDistanceKm: 2.0,
    },
    {
      estimatedPm25: null,
      units: "ug/m3",
      confidenceScore: 0,
      confidenceBand: "INSUFFICIENT",
      freshnessTier: "EXPIRED",
      sourceType: "unavailable",
      verdict: "INSUFFICIENT",
      verdictLabel: "Insufficient reliable data",
      indicativeCpcbBand: baseBand,
      observedAtUtc: null,
      ingestedAtUtc: null,
      nearestStationDistanceKm: null,
    },
  ];

  const freshStationCount = mixedSnapshots.filter((s) =>
    isFreshStationSnapshot(s),
  ).length;
  assert.equal(freshStationCount, 1);

  const badgeKinds = mixedSnapshots.map(
    (s) =>
      describeFreshnessBadge(s.freshnessTier, s.sourceType, s.observedAtUtc)
        .kind,
  );
  assert.deepEqual(badgeKinds, [
    "station",
    "model_fallback",
    "station",
    "missing_observation",
    "unavailable",
  ]);
});

test("CAW-001: Dashboard, Comparison, Map, Analytics, Recommendations, and Home pass sourceType to freshness/timestamp helpers", () => {
  const checkedFiles = [
    "src/components/dashboard/GroundCard.tsx",
    "src/components/dashboard/OverviewStats.tsx",
    "src/components/comparison/ComparisonColumn.tsx",
    "src/pages/RecommendationPage.tsx",
    "src/components/maps/CampusAirMap.tsx",
    "src/components/charts/GroundComparisonChart.tsx",
    "src/components/home/LivePlatformPreview.tsx",
    "src/components/home/AtmosphericWindowVisual.tsx",
  ];
  for (const rel of checkedFiles) {
    const src = readFileSync(resolve(process.cwd(), rel), "utf8");
    assert.ok(
      src.includes("lib/freshness"),
      `${rel} must use source-aware helpers from lib/freshness`,
    );
  }
});

// ---------------------------------------------------------------------------
// CAW-002: API cache invalidation race, deduplication, TTL, forceRefresh, Abort
// ---------------------------------------------------------------------------

function createDeferred<T>() {
  let resolve!: (value: T) => void;
  let reject!: (reason?: unknown) => void;
  const promise = new Promise<T>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}

test("CAW-002: GET cache hit and TTL expiration work cleanly", async () => {
  invalidateApiCache();
  const key = "http://127.0.0.1:8000/v1/test-ttl";
  let calls = 0;

  const first = await getOrFetchCached(
    key,
    async () => {
      calls += 1;
      return { value: `run-${calls}` };
    },
    { ttlMs: 30 },
  );
  assert.deepEqual(first, { value: "run-1" });
  assert.equal(calls, 1);

  // Immediate cache hit
  const hit = await getOrFetchCached(
    key,
    async () => {
      calls += 1;
      return { value: `run-${calls}` };
    },
    { ttlMs: 30 },
  );
  assert.deepEqual(hit, { value: "run-1" });
  assert.equal(calls, 1);

  // Wait past TTL expiration
  await new Promise((r) => setTimeout(r, 45));
  assert.equal(peekApiCache(key), null);

  const afterExpiry = await getOrFetchCached(
    key,
    async () => {
      calls += 1;
      return { value: `run-${calls}` };
    },
    { ttlMs: 30 },
  );
  assert.deepEqual(afterExpiry, { value: "run-2" });
  assert.equal(calls, 2);
});

test("CAW-002: concurrent GET requests deduplicate onto a single in-flight fetch", async () => {
  invalidateApiCache();
  const key = "http://127.0.0.1:8000/v1/test-dedupe";
  const deferred = createDeferred<{ count: number }>();
  let calls = 0;

  const fetcher = () => {
    calls += 1;
    return deferred.promise;
  };

  const p1 = getOrFetchCached(key, fetcher);
  const p2 = getOrFetchCached(key, fetcher);
  const p3 = getOrFetchCached(key, fetcher);
  assert.equal(calls, 1);

  deferred.resolve({ count: 4 });
  const results = await Promise.all([p1, p2, p3]);
  assert.deepEqual(results, [{ count: 4 }, { count: 4 }, { count: 4 }]);
  assert.deepEqual(peekApiCache(key), { count: 4 });
});

test("CAW-002: in-flight GET completing after invalidation cannot repopulate cache and post-invalidation GET gets fresh data", async () => {
  invalidateApiCache();
  const key = "http://127.0.0.1:8000/v1/test-race";
  const staleDeferred = createDeferred<{ version: string }>();
  const freshDeferred = createDeferred<{ version: string }>();
  let calls = 0;

  // 1. Start GET #1 (slow, pre-mutation)
  const pStale = getOrFetchCached(key, () => {
    calls += 1;
    return staleDeferred.promise;
  });
  assert.equal(calls, 1);

  // 2. Mutation succeeds -> invalidate cache while GET #1 is still in flight
  invalidateApiCache();

  // 3. Start GET #2 after invalidation -> must NOT join stale GET #1
  const pFresh = getOrFetchCached(key, () => {
    calls += 1;
    return freshDeferred.promise;
  });
  assert.equal(calls, 2);

  // 4. Original stale GET #1 completes first -> must NOT poison the cache
  staleDeferred.resolve({ version: "stale-v1" });
  assert.deepEqual(await pStale, { version: "stale-v1" });
  assert.equal(peekApiCache(key), null);

  // 5. Post-invalidation GET #2 completes -> populates cache with fresh data
  freshDeferred.resolve({ version: "fresh-v2" });
  assert.deepEqual(await pFresh, { version: "fresh-v2" });
  assert.deepEqual(peekApiCache(key), { version: "fresh-v2" });
});

test("CAW-002: end-to-end api.ts mutation invalidates cache, blocks stale in-flight GET, and failed mutation preserves cache", async () => {
  invalidateApiCache();
  const origFetch = globalThis.fetch;
  const groundsPath = listGroundsPath();

  try {
    const staleGetDeferred = createDeferred<Response>();
    let getCalls = 0;
    let postShouldFail = false;

    globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      const method = (init?.method ?? "GET").toUpperCase();

      if (method === "GET" && url.endsWith("/v1/grounds")) {
        getCalls += 1;
        if (getCalls === 1) {
          return staleGetDeferred.promise;
        }
        return new Response(
          JSON.stringify({
            grounds: [],
            count: getCalls,
            generatedAtUtc: "2026-12-19T12:05:00Z",
          }),
          { status: 200, headers: { "Content-Type": "application/json" } },
        );
      }

      if (method === "POST" && url.endsWith("/v1/grounds")) {
        if (postShouldFail) {
          return new Response(
            JSON.stringify({
              error: {
                code: "ADMIN_KEY_INVALID",
                message: "Invalid X-Admin-Key header.",
                requestId: "req-fail",
              },
            }),
            { status: 403, headers: { "Content-Type": "application/json" } },
          );
        }
        return new Response(
          JSON.stringify({
            ground: {
              groundId: "new-oval",
              name: "New Oval",
              city: "Chennai",
              lat: 13.06,
              lon: 80.27,
              surface: "turf",
              maxRadiusKm: 25,
              active: true,
              createdAtUtc: "2026-12-19T12:04:00Z",
              updatedAtUtc: "2026-12-19T12:04:00Z",
              latestSnapshot: null,
            },
            nearbyStationsBound: 0,
            message: "Created",
          }),
          { status: 201, headers: { "Content-Type": "application/json" } },
        );
      }

      throw new Error(`Unexpected request: ${method} ${url}`);
    }) as typeof fetch;

    // 1. Start GET /v1/grounds (stays in flight)
    const staleListPromise = listGrounds();
    assert.equal(getCalls, 1);

    // 2. Perform successful POST /v1/grounds mutation (invalidates GET cache)
    await createGround(
      { name: "New Oval", city: "Chennai", lat: 13.06, lon: 80.27 },
      "valid-admin-key",
    );

    // 3. Complete stale pre-mutation GET -> must NOT repopulate cache
    staleGetDeferred.resolve(
      new Response(
        JSON.stringify({
          grounds: [],
          count: 1,
          generatedAtUtc: "2026-12-19T12:00:00Z",
        }),
        { status: 200, headers: { "Content-Type": "application/json" } },
      ),
    );
    const staleResult = await staleListPromise;
    assert.equal(staleResult.count, 1);
    assert.equal(peekCachedPath(groundsPath), null);

    // 4. Subsequent GET fetches fresh post-mutation data and caches it
    const freshResult = await listGrounds();
    assert.equal(freshResult.count, 2);
    assert.equal(getCalls, 2);
    assert.equal(peekCachedPath<{ count: number }>(groundsPath)?.count, 2);

    // 5. Failed mutation must NOT invalidate the valid cached GET entry
    postShouldFail = true;
    await assert.rejects(
      () =>
        createGround(
          { name: "Bad Oval", city: "Chennai", lat: 13.06, lon: 80.27 },
          "wrong-key",
        ),
      (err: unknown) => err instanceof ApiClientError && err.status === 403,
    );
    assert.equal(peekCachedPath<{ count: number }>(groundsPath)?.count, 2);
    const cachedAfterFailedMutation = await listGrounds();
    assert.equal(cachedAfterFailedMutation.count, 2);
    assert.equal(getCalls, 2);
  } finally {
    globalThis.fetch = origFetch;
    invalidateApiCache();
  }
});

test("CAW-002: forceRefresh bypasses cache and blocks older in-flight GET from overwriting fresh data", async () => {
  invalidateApiCache();
  const key = "http://127.0.0.1:8000/v1/test-force-refresh";
  const slowNormal = createDeferred<{ v: string }>();
  const fastRefresh = createDeferred<{ v: string }>();

  // Seed initial cached value
  const initial = await getOrFetchCached(key, async () => ({ v: "v1" }));
  assert.deepEqual(initial, { v: "v1" });

  // Force refresh bypasses v1 and caches v2
  const refreshed = await getOrFetchCached(key, async () => ({ v: "v2" }), {
    forceRefresh: true,
  });
  assert.deepEqual(refreshed, { v: "v2" });
  assert.deepEqual(peekApiCache(key), { v: "v2" });

  // Race: slow normal GET starts after invalidation, then forceRefresh finishes first
  invalidateApiCache();
  const pSlow = getOrFetchCached(key, () => slowNormal.promise);
  const pFast = getOrFetchCached(key, () => fastRefresh.promise, {
    forceRefresh: true,
  });

  fastRefresh.resolve({ v: "v3-fresh" });
  assert.deepEqual(await pFast, { v: "v3-fresh" });
  assert.deepEqual(peekApiCache(key), { v: "v3-fresh" });

  slowNormal.resolve({ v: "v3-stale" });
  assert.deepEqual(await pSlow, { v: "v3-stale" });
  // Fresh forceRefresh result must remain intact
  assert.deepEqual(peekApiCache(key), { v: "v3-fresh" });
});

test("CAW-002: failed GET requests do not poison cache and allow subsequent retry", async () => {
  invalidateApiCache();
  const key = "http://127.0.0.1:8000/v1/test-failed-get";
  let attempts = 0;

  await assert.rejects(
    () =>
      getOrFetchCached(key, async () => {
        attempts += 1;
        throw new Error("Transient upstream failure");
      }),
    /Transient upstream failure/,
  );
  assert.equal(attempts, 1);
  assert.equal(peekApiCache(key), null);

  const retryResult = await getOrFetchCached(key, async () => {
    attempts += 1;
    return { ok: true };
  });
  assert.equal(attempts, 2);
  assert.deepEqual(retryResult, { ok: true });
  assert.deepEqual(peekApiCache(key), { ok: true });
});

test("CAW-002: multiple invalidations during concurrent requests only allow latest generation to populate cache", async () => {
  invalidateApiCache();
  const key = "http://127.0.0.1:8000/v1/grounds";
  const otherKey = "http://127.0.0.1:8000/v1/health";

  const d1 = createDeferred<{ gen: number }>();
  const d2 = createDeferred<{ gen: number }>();
  const d3 = createDeferred<{ gen: number }>();
  const dHealth = createDeferred<{ status: string }>();

  // Unrelated health request starts before prefix invalidation
  const pHealth = getOrFetchCached(otherKey, () => dHealth.promise);

  // Generation 0 -> prefix invalidate -> Gen 1 -> global invalidate -> Gen 2
  const p1 = getOrFetchCached(key, () => d1.promise);
  invalidateApiCache("http://127.0.0.1:8000/v1/grounds");

  // Unrelated health request finishes after prefix invalidation -> still caches!
  dHealth.resolve({ status: "ok" });
  await pHealth;
  assert.deepEqual(peekApiCache(otherKey), { status: "ok" });

  const p2 = getOrFetchCached(key, () => d2.promise);
  invalidateApiCache();
  assert.equal(peekApiCache(otherKey), null);

  const p3 = getOrFetchCached(key, () => d3.promise);

  // Complete out of order: latest (p3) first, then stale p1 and p2 afterwards
  d3.resolve({ gen: 2 });
  assert.deepEqual(await p3, { gen: 2 });
  assert.deepEqual(peekApiCache(key), { gen: 2 });

  d1.resolve({ gen: 0 });
  d2.resolve({ gen: 1 });
  assert.deepEqual(await p1, { gen: 0 });
  assert.deepEqual(await p2, { gen: 1 });

  // Neither stale p1 nor stale p2 may overwrite generation 2
  assert.deepEqual(peekApiCache(key), { gen: 2 });
});

test("CAW-002: AbortSignal rejects aborted caller promptly without breaking sibling deduplicated GET", async () => {
  invalidateApiCache();
  const origFetch = globalThis.fetch;

  try {
    let fetchCalls = 0;
    const sharedResponse = createDeferred<Response>();

    globalThis.fetch = (async () => {
      fetchCalls += 1;
      return sharedResponse.promise;
    }) as typeof fetch;

    // 1. Already-aborted signal rejects before touching fetch
    const preAborted = new AbortController();
    preAborted.abort();
    await assert.rejects(
      () => listGrounds(undefined, preAborted.signal),
      (err: unknown) => err instanceof Error && err.name === "AbortError",
    );
    assert.equal(fetchCalls, 0);

    // 2. Two concurrent callers share one fetch; aborting caller A only rejects A
    const controllerA = new AbortController();
    const controllerB = new AbortController();
    const reqA = listGrounds(undefined, controllerA.signal);
    const reqB = listGrounds(undefined, controllerB.signal);
    assert.equal(fetchCalls, 1);

    controllerA.abort();
    await assert.rejects(
      () => reqA,
      (err: unknown) => err instanceof Error && err.name === "AbortError",
    );

    sharedResponse.resolve(
      new Response(
        JSON.stringify({
          grounds: [],
          count: 3,
          generatedAtUtc: "2026-12-19T12:10:00Z",
        }),
        { status: 200, headers: { "Content-Type": "application/json" } },
      ),
    );
    const resB = await reqB;
    assert.equal(resB.count, 3);
  } finally {
    globalThis.fetch = origFetch;
    invalidateApiCache();
  }
});
