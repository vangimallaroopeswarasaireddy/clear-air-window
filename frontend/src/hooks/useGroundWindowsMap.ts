import { useEffect, useState } from "react";
import { getForecastWindows } from "../lib/api";
import type { ForecastWindowsResponse } from "../types/api";

export interface GroundWindowsEntry {
  loading: boolean;
  data: ForecastWindowsResponse | null;
  failed: boolean;
}

export const MAX_WINDOWS_CONCURRENCY = 4;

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

/**
 * Loads ranked 2-hour forecast windows per ground with bounded concurrency
 * without blocking the main ground list or letting one failure break other cards.
 */
export function useGroundWindowsMap(
  groundIds: string[],
  refreshKey = 0,
): Record<string, GroundWindowsEntry> {
  const [entries, setEntries] = useState<Record<string, GroundWindowsEntry>>(
    {},
  );
  const key = groundIds.join(",");

  useEffect(() => {
    const ids = key ? key.split(",") : [];
    if (ids.length === 0) {
      setEntries({});
      return;
    }

    const controller = new AbortController();
    let active = true;

    const initial: Record<string, GroundWindowsEntry> = {};
    for (const id of ids) {
      initial[id] = { loading: true, data: null, failed: false };
    }
    setEntries(initial);

    void runWithConcurrency(ids, MAX_WINDOWS_CONCURRENCY, async (id) => {
      if (!active || controller.signal.aborted) {
        return;
      }
      try {
        const data = await getForecastWindows(
          id,
          { hours: 48, slotLengthHrs: 2 },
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
