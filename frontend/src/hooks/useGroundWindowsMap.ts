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

const DEFAULT_WINDOW_QUERY = { hours: 48, slotLengthHrs: 2 } as const;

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
 * Loads ranked 2-hour forecast windows per ground in parallel without blocking
 * the main ground list or letting a single ground failure break other cards.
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

    void Promise.all(
      idsToFetch.map(async (id) => {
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
          if (err instanceof DOMException && err.name === "AbortError") {
            return;
          }
          if (!active) {
            return;
          }
          setEntries((prev) => ({
            ...prev,
            [id]: { loading: false, data: null, failed: true },
          }));
        }
      }),
    );

    return () => {
      active = false;
      controller.abort();
    };
  }, [key, refreshKey]);

  return entries;
}
