/**
 * Lightweight concurrency-safe in-memory GET response cache with TTL,
 * in-flight request deduplication, and generation-tracked invalidation (CAW-002).
 *
 * Never persists to storage, never caches authenticated /admin routes,
 * bypasses cleanly on forceRefresh=true (Refresh buttons), and prevents
 * stale pre-invalidation in-flight GET responses from repopulating the cache
 * or being reused by post-invalidation callers.
 */

export const DEFAULT_CACHE_TTL_MS = 60_000; // 60s (backend ingests every 5m)
const MAX_CACHE_ENTRIES = 120;

interface CacheEntry {
  data: unknown;
  cachedAt: number;
  ttlMs: number;
}

interface InflightEntry {
  generation: number;
  promise: Promise<unknown>;
}

const responseCache = new Map<string, CacheEntry>();
const inflightRequests = new Map<string, InflightEntry>();
const prefixInvalidations = new Map<string, number>();
const keyInvalidationGen = new Map<string, number>();

let cacheGeneration = 0;
let globalInvalidationGen = 0;

function wasInvalidatedSince(key: string, startGeneration: number): boolean {
  if (globalInvalidationGen > startGeneration) {
    return true;
  }
  const keyGen = keyInvalidationGen.get(key);
  if (keyGen !== undefined && keyGen > startGeneration) {
    return true;
  }
  for (const [prefix, prefixGen] of prefixInvalidations) {
    if (prefixGen > startGeneration && key.startsWith(prefix)) {
      return true;
    }
  }
  return false;
}

export function getCacheGeneration(): number {
  return cacheGeneration;
}

export function peekApiCache<T>(key: string): T | null {
  const entry = responseCache.get(key);
  if (!entry) {
    return null;
  }
  if (Date.now() - entry.cachedAt >= entry.ttlMs) {
    responseCache.delete(key);
    return null;
  }
  return entry.data as T;
}

export function writeApiCache<T>(
  key: string,
  data: T,
  ttlMs = DEFAULT_CACHE_TTL_MS,
): void {
  if (ttlMs <= 0) {
    return;
  }
  if (responseCache.size >= MAX_CACHE_ENTRIES && !responseCache.has(key)) {
    const oldestKey = responseCache.keys().next().value;
    if (oldestKey !== undefined) {
      responseCache.delete(oldestKey);
    }
  }
  responseCache.set(key, {
    data,
    cachedAt: Date.now(),
    ttlMs,
  });
}

export function invalidateApiCache(pathPrefix?: string): void {
  cacheGeneration += 1;

  if (!pathPrefix) {
    globalInvalidationGen = cacheGeneration;
    responseCache.clear();
    inflightRequests.clear();
    prefixInvalidations.clear();
    keyInvalidationGen.clear();
    return;
  }

  prefixInvalidations.set(pathPrefix, cacheGeneration);
  for (const key of responseCache.keys()) {
    if (key.startsWith(pathPrefix)) {
      responseCache.delete(key);
    }
  }
  for (const key of inflightRequests.keys()) {
    if (key.startsWith(pathPrefix)) {
      inflightRequests.delete(key);
    }
  }
}

export function getOrFetchCached<T>(
  key: string,
  fetcher: () => Promise<T>,
  options?: { ttlMs?: number; forceRefresh?: boolean },
): Promise<T> {
  const ttlMs = options?.ttlMs ?? DEFAULT_CACHE_TTL_MS;
  const forceRefresh = options?.forceRefresh ?? false;

  if (!forceRefresh) {
    const cached = peekApiCache<T>(key);
    if (cached !== null) {
      return Promise.resolve(cached);
    }
    const existing = inflightRequests.get(key);
    if (existing) {
      return existing.promise as Promise<T>;
    }
  }

  let requestGen: number;
  if (forceRefresh) {
    cacheGeneration += 1;
    requestGen = cacheGeneration;
    keyInvalidationGen.set(key, requestGen);
    if (keyInvalidationGen.size > MAX_CACHE_ENTRIES * 2) {
      const oldestKey = keyInvalidationGen.keys().next().value;
      if (oldestKey !== undefined) {
        keyInvalidationGen.delete(oldestKey);
      }
    }
  } else {
    requestGen = cacheGeneration;
  }

  let rawPromise: Promise<T>;
  try {
    rawPromise = fetcher();
  } catch (err) {
    return Promise.reject(err);
  }

  const entry: InflightEntry = {
    generation: requestGen,
    promise: rawPromise,
  };

  const requestPromise = rawPromise
    .then((result) => {
      if (!wasInvalidatedSince(key, requestGen) && ttlMs > 0) {
        writeApiCache(key, result, ttlMs);
      }
      return result;
    })
    .finally(() => {
      if (inflightRequests.get(key) === entry) {
        inflightRequests.delete(key);
      }
    });

  entry.promise = requestPromise;
  if (!wasInvalidatedSince(key, requestGen)) {
    inflightRequests.set(key, entry);
  }
  return requestPromise;
}
