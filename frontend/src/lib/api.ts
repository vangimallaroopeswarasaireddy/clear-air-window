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
}

async function apiRequest<T>(
  path: string,
  options: RequestOptions = {},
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

export function getHealth(signal?: AbortSignal): Promise<HealthResponse> {
  return apiRequest<HealthResponse>("/v1/health", { signal });
}

export function listGrounds(
  params?: { city?: string; includeInactive?: boolean },
  signal?: AbortSignal,
): Promise<GroundListResponse> {
  const qs = buildQuery({
    city: params?.city,
    includeInactive: params?.includeInactive ? true : undefined,
  });
  return apiRequest<GroundListResponse>(`/v1/grounds${qs}`, { signal });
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

export function getGroundStations(
  groundId: string,
  radiusKm = 25,
  signal?: AbortSignal,
): Promise<GroundStationsResponse> {
  const qs = buildQuery({ radiusKm });
  return apiRequest<GroundStationsResponse>(
    `/v1/grounds/${encodeURIComponent(groundId)}/stations${qs}`,
    { signal },
  );
}

export function getLatestObservation(
  groundId: string,
  sim?: SimulationParams,
  signal?: AbortSignal,
): Promise<LatestObservationResponse> {
  const qs = buildQuery(simulationQueryFields(sim));
  return apiRequest<LatestObservationResponse>(
    `/v1/grounds/${encodeURIComponent(groundId)}/observations/latest${qs}`,
    { signal },
  );
}

export function getObservationHistory(
  groundId: string,
  hours = 24,
  signal?: AbortSignal,
): Promise<ObservationHistoryResponse> {
  const qs = buildQuery({ hours });
  return apiRequest<ObservationHistoryResponse>(
    `/v1/grounds/${encodeURIComponent(groundId)}/observations/history${qs}`,
    { signal },
  );
}

export function getForecastWindows(
  groundId: string,
  options?: { hours?: number; slotLengthHrs?: number },
  signal?: AbortSignal,
): Promise<ForecastWindowsResponse> {
  const qs = buildQuery({
    hours: options?.hours ?? 48,
    slotLengthHrs: options?.slotLengthHrs ?? 2,
  });
  return apiRequest<ForecastWindowsResponse>(
    `/v1/grounds/${encodeURIComponent(groundId)}/windows${qs}`,
    { signal },
  );
}

export function getConfidenceDetail(
  groundId: string,
  sim?: SimulationParams,
  signal?: AbortSignal,
): Promise<ConfidenceDetailResponse> {
  const qs = buildQuery(simulationQueryFields(sim));
  return apiRequest<ConfidenceDetailResponse>(
    `/v1/grounds/${encodeURIComponent(groundId)}/confidence${qs}`,
    { signal },
  );
}

export function compareGrounds(
  groundIds: string[],
  sim?: SimulationParams,
  signal?: AbortSignal,
): Promise<CompareResponse> {
  const qs = buildQuery({
    groundIds: groundIds.join(","),
    ...simulationQueryFields(sim),
  });
  return apiRequest<CompareResponse>(`/v1/compare${qs}`, { signal });
}

export function getRecommendations(
  groundIds: string[],
  options?: {
    windowStartUtc?: string;
    durationHrs?: number;
    simulation?: SimulationParams;
  },
  signal?: AbortSignal,
): Promise<RecommendationResponse> {
  const qs = buildQuery({
    groundIds: groundIds.join(","),
    windowStartUtc: options?.windowStartUtc,
    durationHrs: options?.durationHrs ?? 2,
    ...simulationQueryFields(options?.simulation),
  });
  return apiRequest<RecommendationResponse>(`/v1/recommendations${qs}`, {
    signal,
  });
}

export function getAdminIngestionStatus(
  adminKey: string,
  limit = 20,
  signal?: AbortSignal,
): Promise<AdminIngestionStatusResponse> {
  const qs = buildQuery({ limit });
  return apiRequest<AdminIngestionStatusResponse>(
    `/v1/admin/ingestion-status${qs}`,
    { adminKey, signal },
  );
}
