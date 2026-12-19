import { listGrounds, listGroundsPath } from "../lib/api";
import type { GroundListResponse } from "../types/api";
import { useApiResource, type ApiResourceState } from "./useApiResource";

export function useGrounds(params?: {
  city?: string;
  includeInactive?: boolean;
  enabled?: boolean;
}): ApiResourceState<GroundListResponse> {
  const city = params?.city ?? "";
  const includeInactive = params?.includeInactive ?? false;
  const enabled = params?.enabled ?? true;
  const queryParams = {
    city: city || undefined,
    includeInactive,
  };

  return useApiResource(
    (signal, { forceRefresh }) =>
      listGrounds(queryParams, signal, { forceRefresh }),
    [city, includeInactive],
    enabled,
    { cachePath: enabled ? listGroundsPath(queryParams) : null },
  );
}
