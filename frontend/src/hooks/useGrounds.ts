import { listGrounds } from "../lib/api";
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

  return useApiResource(
    (signal) =>
      listGrounds(
        {
          city: city || undefined,
          includeInactive,
        },
        signal,
      ),
    [city, includeInactive],
    enabled,
  );
}
