/**
 * Lightweight in-memory GET response cache with TTL and in-flight request
 * deduplication. Never persists to storage, never caches authenticated /admin
 * routes, and always bypasses when forceRefresh=true (Refresh buttons) or
 * clears automatically after ground CRUD mutations.
 */

export const DEFAULT_CACHE_TTL_MS = 60_000; // 60s (backend ingests every 5m)
const MAX_CACHE_ENTRIES = 120;

interface CacheEntry {
  data: unknown;
  cachedAt: number;
  ttlMs: number;
}

const responseCache = new Map<string, CacheEntry>();
const inflightRequests = new Map<string, Promise<unknown>>();

export function peekApiCache<T>(key: string): T | null {
  const entry = responseCache.get(key);
  if (!entry) {
    return null;
  }
  if (Date.now() - entry.cachedAt > entry.ttlMs) {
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
  if (!pathPrefix) {
    responseCache.clear();
    return;
  }
  for (const key of responseCache.keys()) {
    if (key.startsWith(pathPrefix)) {
      responseCache.delete(key);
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
      return existing as Promise<T>;
    }
  }

  const requestPromise = fetcher()
    .then((result) => {
      writeApiCache(key, result, ttlMs);
      return result;
    })
    .finally(() => {
      if (inflightRequests.get(key) === requestPromise) {
        inflightRequests.delete(key);
      }
    });

  inflightRequests.set(key, requestPromise);
  return requestPromise;
}
