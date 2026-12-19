import { useEffect, useRef, useState } from "react";
import {
  getForecastWindows,
  getForecastWindowsPath,
  peekCachedPath,
} from "../lib/api";
import type { ForecastWindowsResponse } from "../types/api";

export interface GroundWindowsEntry {
  loading: boolean;
  data: ForecastWindowsResponse | null;
  failed: boolean;
}

export const MAX_WINDOWS_CONCURRENCY = 4;

const DEFAULT_WINDOW_QUERY = { hours: 48, slotLengthHrs: 2 } as const;

/**
 * Runs async tasks across items with bounded concurrency so large ground lists
 * fetch every ground's forecast without exceeding API Gateway throttle limits.
 */
export async function runWithConcurrency<T>(
  items: readonly T[],
  limit: number,
  worker: (item: T) => Promise<void>,
): Promise<void> {
  if (items.length === 0) {
    return;
  }
  const poolSize = Math.max(1, Math.min(limit, items.length));
  let nextIndex = 0;

  async function runWorker(): Promise<void> {
    while (nextIndex < items.length) {
      const current = items[nextIndex];
      nextIndex += 1;
      if (current === undefined) {
        continue;
      }
      await worker(current);
    }
  }

  await Promise.all(Array.from({ length: poolSize }, () => runWorker()));
}

function isAbortError(err: unknown): boolean {
  return (
    (err instanceof DOMException || err instanceof Error) &&
    err.name === "AbortError"
  );
}

function hydrateWindowsFromCache(
  ids: string[],
): Record<string, GroundWindowsEntry> {
  const hydrated: Record<string, GroundWindowsEntry> = {};
  for (const id of ids) {
    const cached = peekCachedPath<ForecastWindowsResponse>(
      getForecastWindowsPath(id, DEFAULT_WINDOW_QUERY),
    );
    if (cached !== null) {
      hydrated[id] = { loading: false, data: cached, failed: false };
    } else {
      hydrated[id] = { loading: true, data: null, failed: false };
    }
  }
  return hydrated;
}

/**
 * Loads ranked 2-hour forecast windows per ground with bounded concurrency
 * without blocking the main ground list or letting one failure break other cards.
 * Hydrates synchronously from the 60s GET cache so filter switches and route
 * revisits never flash spinners or trigger redundant /windows calls.
 */
export function useGroundWindowsMap(
  groundIds: string[],
  refreshKey = 0,
): Record<string, GroundWindowsEntry> {
  const [entries, setEntries] = useState<Record<string, GroundWindowsEntry>>(
    () => hydrateWindowsFromCache(groundIds),
  );
  const key = groundIds.join(",");
  const lastRefreshKeyRef = useRef<number>(refreshKey);

  useEffect(() => {
    const ids = key ? key.split(",") : [];
    const forceRefresh = refreshKey !== lastRefreshKeyRef.current;
    lastRefreshKeyRef.current = refreshKey;

    if (ids.length === 0) {
      setEntries({});
      return;
    }

    const nextEntries: Record<string, GroundWindowsEntry> = {};
    const idsToFetch: string[] = [];

    for (const id of ids) {
      const cached = peekCachedPath<ForecastWindowsResponse>(
        getForecastWindowsPath(id, DEFAULT_WINDOW_QUERY),
      );
      if (!forceRefresh && cached !== null) {
        nextEntries[id] = { loading: false, data: cached, failed: false };
      } else {
        nextEntries[id] = {
          loading: true,
          data: forceRefresh ? cached : null,
          failed: false,
        };
        idsToFetch.push(id);
      }
    }

    setEntries(nextEntries);

    if (idsToFetch.length === 0) {
      return;
    }

    const controller = new AbortController();
    let active = true;

    void runWithConcurrency(idsToFetch, MAX_WINDOWS_CONCURRENCY, async (id) => {
      if (!active || controller.signal.aborted) {
        return;
      }
      try {
        const data = await getForecastWindows(
          id,
          { ...DEFAULT_WINDOW_QUERY, forceRefresh },
          controller.signal,
        );
        if (!active) {
          return;
        }
        setEntries((prev) => ({
          ...prev,
          [id]: { loading: false, data, failed: false },
        }));
      } catch (err) {
        if (isAbortError(err) || !active) {
          return;
        }
        setEntries((prev) => ({
          ...prev,
          [id]: { loading: false, data: null, failed: true },
        }));
      }
    });

    return () => {
      active = false;
      controller.abort();
    };
  }, [key, refreshKey]);

  return entries;
}
