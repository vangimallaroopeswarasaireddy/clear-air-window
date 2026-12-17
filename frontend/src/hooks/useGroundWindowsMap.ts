import { useEffect, useState } from "react";
import { getForecastWindows } from "../lib/api";
import type { ForecastWindowsResponse } from "../types/api";

export interface GroundWindowsEntry {
  loading: boolean;
  data: ForecastWindowsResponse | null;
  failed: boolean;
}

/**
 * Loads ranked 2-hour forecast windows per ground in parallel without blocking
 * the main ground list or letting a single ground failure break other cards.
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

    void Promise.all(
      ids.map(async (id) => {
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
