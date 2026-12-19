import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import test from "node:test";
import {
  formatIstTimeRange,
  formatPm25,
  formatRelativeAge,
} from "../src/lib/format";
import { ApiClientError, getApiBaseUrl, getHealth } from "../src/lib/api";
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
