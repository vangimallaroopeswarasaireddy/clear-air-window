import { useCallback, useEffect, useRef, useState } from "react";
import { ApiClientError, peekCachedPath } from "../lib/api";

export interface ApiResourceState<T> {
  data: T | null;
  loading: boolean;
  error: ApiClientError | null;
  refetch: () => void;
}

export interface ApiResourceFetchContext {
  forceRefresh: boolean;
}

export interface ApiResourceOptions {
  /**
   * Optional public GET path (e.g. "/v1/grounds") used to hydrate
   * synchronously from the in-memory cache and avoid spinner flashes across
   * tab transitions or filter changes.
   */
  cachePath?: string | null;
}

export function useApiResource<T>(
  fetcher: (signal: AbortSignal, context: ApiResourceFetchContext) => Promise<T>,
  deps: readonly unknown[],
  enabled = true,
  options?: ApiResourceOptions,
): ApiResourceState<T> {
  const cachePath = options?.cachePath ?? null;

  const [data, setData] = useState<T | null>(() =>
    enabled && cachePath ? peekCachedPath<T>(cachePath) : null,
  );
  const [loading, setLoading] = useState<boolean>(() => {
    if (!enabled) {
      return false;
    }
    if (cachePath && peekCachedPath<T>(cachePath) !== null) {
      return false;
    }
    return true;
  });
  const [error, setError] = useState<ApiClientError | null>(null);
  const [reloadToken, setReloadToken] = useState<number>(0);
  const lastReloadTokenRef = useRef<number>(0);

  const refetch = useCallback(() => {
    setReloadToken((prev) => prev + 1);
  }, []);

  useEffect(() => {
    const forceRefresh = reloadToken !== lastReloadTokenRef.current;
    lastReloadTokenRef.current = reloadToken;

    if (!enabled) {
      setData(null);
      setError(null);
      setLoading(false);
      return;
    }

    if (!forceRefresh && cachePath) {
      const cached = peekCachedPath<T>(cachePath);
      if (cached !== null) {
        setData(cached);
        setError(null);
        setLoading(false);
        return;
      }
    }

    const controller = new AbortController();
    let active = true;

    setLoading(true);
    setError(null);

    fetcher(controller.signal, { forceRefresh })
      .then((result) => {
        if (active) {
          setData(result);
          setLoading(false);
        }
      })
      .catch((err: unknown) => {
        if (!active) {
          return;
        }
        if (
          (err instanceof DOMException || err instanceof Error) &&
          err.name === "AbortError"
        ) {
          return;
        }
        setData(null);
        if (err instanceof ApiClientError) {
          setError(err);
        } else {
          setError(
            new ApiClientError(
              err instanceof Error ? err.message : "Unexpected client error.",
              { status: 0, code: "CLIENT_ERROR" },
            ),
          );
        }
        setLoading(false);
      });

    return () => {
      active = false;
      controller.abort();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [...deps, enabled, reloadToken, cachePath]);

  return { data, loading, error, refetch };
}
