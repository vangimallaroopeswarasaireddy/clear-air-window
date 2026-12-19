import type {
  AdminIngestionStatusResponse,
  CompareResponse,
  ConfidenceDetailResponse,
  ErrorResponse,
  ForecastWindowsResponse,
  GroundCreateRequest,
  GroundListResponse,
  GroundMutationResponse,
  GroundStationsResponse,
  GroundUpdateRequest,
  HealthResponse,
  LatestObservationResponse,
  ObservationHistoryResponse,
  RecommendationResponse,
  SimulationParams,
} from "../types/api";
import {
  DEFAULT_CACHE_TTL_MS,
  getOrFetchCached,
  invalidateApiCache,
  peekApiCache,
} from "./cache";

export class ApiClientError extends Error {
  readonly status: number;
  readonly code: string;
  readonly requestId: string | null;

  constructor(
    message: string,
    options: { status: number; code: string; requestId?: string | null },
  ) {
    super(message);
    this.name = "ApiClientError";
    this.status = options.status;
    this.code = options.code;
    this.requestId = options.requestId ?? null;
  }
}

export const REQUEST_TIMEOUT_MS = 15000;

export function getApiBaseUrl(): string {
  const raw = import.meta.env?.VITE_API_BASE_URL;
  if (typeof raw !== "string") {
    return "";
  }
  const trimmed = raw.trim().replace(/\/+$/, "").replace(/\/v1$/i, "");
  if (!trimmed) {
    return "";
  }
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
      return "";
    }
  } catch {
    return "";
  }
  return trimmed;
}

export function isApiConfigured(): boolean {
  return getApiBaseUrl().length > 0;
}

function isErrorResponse(value: unknown): value is ErrorResponse {
  if (typeof value !== "object" || value === null || !("error" in value)) {
    return false;
  }
  const err = (value as { error: unknown }).error;
  return (
    typeof err === "object" &&
    err !== null &&
    "code" in err &&
    "message" in err &&
    typeof (err as { code: unknown }).code === "string" &&
    typeof (err as { message: unknown }).message === "string"
  );
}

function buildQuery(
  params: Record<string, string | number | boolean | undefined | null>,
): string {
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value === undefined || value === null || value === "") {
      continue;
    }
    search.set(key, String(value));
  }
  const encoded = search.toString();
  return encoded ? `?${encoded}` : "";
}

function simulationQueryFields(
  sim?: SimulationParams,
): Record<string, string | number | undefined> {
  if (!sim) {
    return {};
  }
  const staleIds = sim.staleStationIds?.filter((id) => id.trim().length > 0);
  return {
    staleStationIds: staleIds && staleIds.length > 0 ? staleIds.join(",") : undefined,
    ageOffsetMins:
      typeof sim.ageOffsetMins === "number" && sim.ageOffsetMins > 0
        ? Math.round(sim.ageOffsetMins)
        : undefined,
  };
}

interface RequestOptions {
  method?: "GET" | "POST" | "PUT" | "DELETE";
  body?: unknown;
  adminKey?: string;
  signal?: AbortSignal;
  /** Enables in-memory GET caching for public read-only endpoints. */
  cacheTtlMs?: number;
  /** Bypasses cache and fetches fresh live data from the API. */
  forceRefresh?: boolean;
}

export interface CacheableRequestOptions {
  forceRefresh?: boolean;
}

async function performFetch<T>(
  path: string,
  options: RequestOptions,
): Promise<T> {
  const baseUrl = getApiBaseUrl();
  if (!baseUrl) {
    throw new ApiClientError(
      "VITE_API_BASE_URL is not configured. Copy frontend/.env.example to frontend/.env.local and set your backend API URL.",
      { status: 0, code: "API_NOT_CONFIGURED" },
    );
  }

  const headers: Record<string, string> = {
    Accept: "application/json",
  };

  if (options.body !== undefined) {
    headers["Content-Type"] = "application/json";
  }

  if (options.adminKey && options.adminKey.trim().length > 0) {
    headers["X-Admin-Key"] = options.adminKey.trim();
  }

  const controller = new AbortController();
  let timedOut = false;
  const timeoutId = setTimeout(() => {
    timedOut = true;
    controller.abort();
  }, REQUEST_TIMEOUT_MS);

  const forwardAbort = () => controller.abort();
  if (options.signal) {
    if (options.signal.aborted) {
      clearTimeout(timeoutId);
      throw new DOMException("Aborted", "AbortError");
    }
    options.signal.addEventListener("abort", forwardAbort, { once: true });
  }

  let response: Response;
  try {
    response = await fetch(`${baseUrl}${path}`, {
      method: options.method ?? "GET",
      headers,
      body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
      signal: controller.signal,
    });
  } catch (err) {
    if (
      !timedOut &&
      (err instanceof DOMException || err instanceof Error) &&
      err.name === "AbortError"
    ) {
      throw err;
    }
    if (timedOut) {
      throw new ApiClientError(
        `Request to ${baseUrl}${path} timed out after ${REQUEST_TIMEOUT_MS / 1000}s.`,
        { status: 0, code: "TIMEOUT" },
      );
    }
    throw new ApiClientError(
      `Unable to reach the Clear Air Window API at ${baseUrl}. Confirm the backend server is running and CORS allows this origin.`,
      { status: 0, code: "NETWORK_ERROR" },
    );
  } finally {
    clearTimeout(timeoutId);
    if (options.signal) {
      options.signal.removeEventListener("abort", forwardAbort);
    }
  }

  const requestIdHeader = response.headers.get("X-Request-Id");
  let payload: unknown = null;
  const contentType = (response.headers.get("Content-Type") ?? "").toLowerCase();
  if (contentType.includes("application/json") || contentType.includes("+json")) {
    try {
      payload = await response.json();
    } catch {
      payload = null;
    }
  }

  if (!response.ok) {
    if (isErrorResponse(payload)) {
      throw new ApiClientError(payload.error.message, {
        status: response.status,
        code: payload.error.code,
        requestId: payload.error.requestId || requestIdHeader,
      });
    }
    throw new ApiClientError(
      `API request failed with HTTP ${response.status} (${response.statusText || "Error"}).`,
      {
        status: response.status,
        code: `HTTP_${response.status}`,
        requestId: requestIdHeader,
      },
    );
  }

  if (payload === null) {
    throw new ApiClientError(
      "API returned an empty or non-JSON response where JSON was expected.",
      {
        status: response.status,
        code: "INVALID_RESPONSE",
        requestId: requestIdHeader,
      },
    );
  }

  return payload as T;
}

function raceWithAbortSignal<T>(
  promise: Promise<T>,
  signal?: AbortSignal,
): Promise<T> {
  if (!signal) {
    return promise;
  }
  if (signal.aborted) {
    return Promise.reject(new DOMException("Aborted", "AbortError"));
  }
  return new Promise<T>((resolve, reject) => {
    const onAbort = () => {
      reject(new DOMException("Aborted", "AbortError"));
    };
    signal.addEventListener("abort", onAbort, { once: true });
    promise.then(
      (value) => {
        signal.removeEventListener("abort", onAbort);
        resolve(value);
      },
      (err: unknown) => {
        signal.removeEventListener("abort", onAbort);
        reject(err);
      },
    );
  });
}

async function apiRequest<T>(
  path: string,
  options: RequestOptions = {},
): Promise<T> {
  const method = options.method ?? "GET";
  const isCacheableGet =
    method === "GET" &&
    !options.adminKey &&
    !path.startsWith("/v1/admin/") &&
    (options.cacheTtlMs ?? DEFAULT_CACHE_TTL_MS) > 0;

  if (isCacheableGet) {
    if (options.signal?.aborted) {
      throw new DOMException("Aborted", "AbortError");
    }
    // Share a single un-aborted network call across concurrent subscribers so
    // rapid route switches never cancel sibling subscribers, while still
    // rejecting an aborted caller's own Promise promptly with AbortError.
    const cacheKey = `${getApiBaseUrl()}${path}`;
    const sharedPromise = getOrFetchCached<T>(
      cacheKey,
      () => performFetch<T>(path, { ...options, signal: undefined }),
      {
        ttlMs: options.cacheTtlMs ?? DEFAULT_CACHE_TTL_MS,
        forceRefresh: options.forceRefresh,
      },
    );
    return raceWithAbortSignal(sharedPromise, options.signal);
  }

  const result = await performFetch<T>(path, options);
  if (method !== "GET") {
    invalidateApiCache();
  }
  return result;
}

export function buildApiCacheKey(path: string): string {
  return `${getApiBaseUrl()}${path}`;
}

export function peekCachedPath<T>(path: string): T | null {
  return peekApiCache<T>(buildApiCacheKey(path));
}

export function getHealthPath(): string {
  return "/v1/health";
}

export function getHealth(
  signal?: AbortSignal,
  options?: CacheableRequestOptions & { cacheTtlMs?: number },
): Promise<HealthResponse> {
  return apiRequest<HealthResponse>(getHealthPath(), {
    signal,
    cacheTtlMs: options?.cacheTtlMs ?? 30_000,
    forceRefresh: options?.forceRefresh,
  });
}

export function listGroundsPath(params?: {
  city?: string;
  includeInactive?: boolean;
}): string {
  const qs = buildQuery({
    city: params?.city,
    includeInactive: params?.includeInactive ? true : undefined,
  });
  return `/v1/grounds${qs}`;
}

export function listGrounds(
  params?: { city?: string; includeInactive?: boolean },
  signal?: AbortSignal,
  options?: CacheableRequestOptions,
): Promise<GroundListResponse> {
  return apiRequest<GroundListResponse>(listGroundsPath(params), {
    signal,
    forceRefresh: options?.forceRefresh,
  });
}

export function createGround(
  payload: GroundCreateRequest,
  adminKey: string,
  signal?: AbortSignal,
): Promise<GroundMutationResponse> {
  return apiRequest<GroundMutationResponse>("/v1/grounds", {
    method: "POST",
    body: payload,
    adminKey,
    signal,
  });
}

export function updateGround(
  groundId: string,
  payload: GroundUpdateRequest,
  adminKey: string,
  signal?: AbortSignal,
): Promise<GroundMutationResponse> {
  return apiRequest<GroundMutationResponse>(
    `/v1/grounds/${encodeURIComponent(groundId)}`,
    {
      method: "PUT",
      body: payload,
      adminKey,
      signal,
    },
  );
}

export function deleteGround(
  groundId: string,
  adminKey: string,
  signal?: AbortSignal,
): Promise<GroundMutationResponse> {
  return apiRequest<GroundMutationResponse>(
    `/v1/grounds/${encodeURIComponent(groundId)}`,
    {
      method: "DELETE",
      adminKey,
      signal,
    },
  );
}

export function getGroundStationsPath(groundId: string, radiusKm = 25): string {
  const qs = buildQuery({ radiusKm });
  return `/v1/grounds/${encodeURIComponent(groundId)}/stations${qs}`;
}

export function getGroundStations(
  groundId: string,
  radiusKm = 25,
  signal?: AbortSignal,
  options?: CacheableRequestOptions,
): Promise<GroundStationsResponse> {
  return apiRequest<GroundStationsResponse>(
    getGroundStationsPath(groundId, radiusKm),
    { signal, forceRefresh: options?.forceRefresh },
  );
}

export function getLatestObservation(
  groundId: string,
  sim?: SimulationParams,
  signal?: AbortSignal,
  options?: CacheableRequestOptions,
): Promise<LatestObservationResponse> {
  const qs = buildQuery(simulationQueryFields(sim));
  return apiRequest<LatestObservationResponse>(
    `/v1/grounds/${encodeURIComponent(groundId)}/observations/latest${qs}`,
    { signal, forceRefresh: options?.forceRefresh },
  );
}

export function getObservationHistoryPath(groundId: string, hours = 24): string {
  const qs = buildQuery({ hours });
  return `/v1/grounds/${encodeURIComponent(groundId)}/observations/history${qs}`;
}

export function getObservationHistory(
  groundId: string,
  hours = 24,
  signal?: AbortSignal,
  options?: CacheableRequestOptions,
): Promise<ObservationHistoryResponse> {
  return apiRequest<ObservationHistoryResponse>(
    getObservationHistoryPath(groundId, hours),
    { signal, forceRefresh: options?.forceRefresh },
  );
}

export function getForecastWindowsPath(
  groundId: string,
  options?: { hours?: number; slotLengthHrs?: number },
): string {
  const qs = buildQuery({
    hours: options?.hours ?? 48,
    slotLengthHrs: options?.slotLengthHrs ?? 2,
  });
  return `/v1/grounds/${encodeURIComponent(groundId)}/windows${qs}`;
}

export function getForecastWindows(
  groundId: string,
  options?: { hours?: number; slotLengthHrs?: number; forceRefresh?: boolean },
  signal?: AbortSignal,
): Promise<ForecastWindowsResponse> {
  return apiRequest<ForecastWindowsResponse>(
    getForecastWindowsPath(groundId, options),
    { signal, forceRefresh: options?.forceRefresh },
  );
}

export function getConfidenceDetail(
  groundId: string,
  sim?: SimulationParams,
  signal?: AbortSignal,
  options?: CacheableRequestOptions,
): Promise<ConfidenceDetailResponse> {
  const qs = buildQuery(simulationQueryFields(sim));
  return apiRequest<ConfidenceDetailResponse>(
    `/v1/grounds/${encodeURIComponent(groundId)}/confidence${qs}`,
    { signal, forceRefresh: options?.forceRefresh },
  );
}

export function compareGroundsPath(
  groundIds: string[],
  sim?: SimulationParams,
): string {
  const qs = buildQuery({
    groundIds: groundIds.join(","),
    ...simulationQueryFields(sim),
  });
  return `/v1/compare${qs}`;
}

export function compareGrounds(
  groundIds: string[],
  sim?: SimulationParams,
  signal?: AbortSignal,
  options?: CacheableRequestOptions,
): Promise<CompareResponse> {
  return apiRequest<CompareResponse>(compareGroundsPath(groundIds, sim), {
    signal,
    forceRefresh: options?.forceRefresh,
  });
}

export function getRecommendationsPath(
  groundIds: string[],
  options?: {
    windowStartUtc?: string;
    durationHrs?: number;
    simulation?: SimulationParams;
  },
): string {
  const qs = buildQuery({
    groundIds: groundIds.join(","),
    windowStartUtc: options?.windowStartUtc,
    durationHrs: options?.durationHrs ?? 2,
    ...simulationQueryFields(options?.simulation),
  });
  return `/v1/recommendations${qs}`;
}

export function getRecommendations(
  groundIds: string[],
  options?: {
    windowStartUtc?: string;
    durationHrs?: number;
    simulation?: SimulationParams;
    forceRefresh?: boolean;
  },
  signal?: AbortSignal,
): Promise<RecommendationResponse> {
  return apiRequest<RecommendationResponse>(
    getRecommendationsPath(groundIds, options),
    {
      signal,
      forceRefresh: options?.forceRefresh,
    },
  );
}

export function getAdminIngestionStatus(
  adminKey: string,
  limit = 20,
  signal?: AbortSignal,
): Promise<AdminIngestionStatusResponse> {
  const qs = buildQuery({ limit });
  return apiRequest<AdminIngestionStatusResponse>(
    `/v1/admin/ingestion-status${qs}`,
    { adminKey, signal, cacheTtlMs: 0 },
  );
}
