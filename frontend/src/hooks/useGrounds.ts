import { listGrounds, listGroundsPath } from "../lib/api";
import type { GroundListResponse } from "../types/api";
import { useApiResource, type ApiResourceState } from "./useApiResource";

export function useGrounds(params?: {
  city?: string;
  includeInactive?: boolean;
}): ApiResourceState<GroundListResponse> {
  const city = params?.city ?? "";
  const includeInactive = params?.includeInactive ?? false;
  const queryParams = {
    city: city || undefined,
    includeInactive,
  };

  return useApiResource(
    (signal, { forceRefresh }) =>
      listGrounds(queryParams, signal, { forceRefresh }),
    [city, includeInactive],
    true,
    { cachePath: listGroundsPath(queryParams) },
  );
}
