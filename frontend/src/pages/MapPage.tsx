import { useEffect, useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { Compass, PlusCircle, RefreshCw } from "lucide-react";
import { getGroundStations, getGroundStationsPath } from "../lib/api";
import {
  formatAgeMinutes,
  formatDistanceKm,
  formatIstDateTime,
  formatPm25,
} from "../lib/format";
import { useApiResource } from "../hooks/useApiResource";
import { useGrounds } from "../hooks/useGrounds";
import { Button, ButtonLink } from "../components/common/Button";
import { PageHeader } from "../components/common/PageHeader";
import { FreshnessBadge } from "../components/common/FreshnessBadge";
import {
  EmptyStateCard,
  ErrorStateCard,
  LoadingCard,
} from "../components/common/StateCard";
import { CampusAirMap } from "../components/maps/CampusAirMap";
import { MapLegend } from "../components/maps/MapLegend";

const RADIUS_OPTIONS = [10, 25, 50] as const;

export function MapPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const [radiusKm, setRadiusKm] = useState<number>(25);
  const [showAllGrounds, setShowAllGrounds] = useState<boolean>(true);

  const groundsQuery = useGrounds();
  const grounds = useMemo(
    () => groundsQuery.data?.grounds ?? [],
    [groundsQuery.data],
  );

  const selectedGroundId = searchParams.get("groundId") ?? "";
  const [invalidGroundNotice, setInvalidGroundNotice] = useState<string | null>(
    null,
  );

  useEffect(() => {
    const first = grounds[0];
    if (!first) {
      return;
    }
    const matchesExisting = grounds.some(
      (g) => g.groundId === selectedGroundId,
    );
    if (!selectedGroundId || !matchesExisting) {
      if (selectedGroundId && !matchesExisting) {
        setInvalidGroundNotice(
          `Ground "${selectedGroundId}" was not found. Showing ${first.name} instead.`,
        );
      } else {
        setInvalidGroundNotice(null);
      }
      const next = new URLSearchParams(searchParams);
      next.set("groundId", first.groundId);
      setSearchParams(next, { replace: true });
    }
  }, [grounds, selectedGroundId, searchParams, setSearchParams]);

  const selectedGround = useMemo(
    () => grounds.find((g) => g.groundId === selectedGroundId) ?? null,
    [grounds, selectedGroundId],
  );

  const handleSelectGround = (groundId: string) => {
    setInvalidGroundNotice(null);
    const next = new URLSearchParams(searchParams);
    next.set("groundId", groundId);
    setSearchParams(next, { replace: true });
  };

  const stationsQuery = useApiResource(
    (signal, { forceRefresh }) =>
      getGroundStations(selectedGroundId, radiusKm, signal, { forceRefresh }),
    [selectedGroundId, radiusKm],
    Boolean(selectedGround),
    {
      cachePath: selectedGround
        ? getGroundStationsPath(selectedGroundId, radiusKm)
        : null,
    },
  );

  const stations =
    !stationsQuery.loading && stationsQuery.data?.groundId === selectedGroundId
      ? stationsQuery.data.stations
      : [];

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Geospatial Station Coverage"
        title="Interactive Map"
        description="Inspect verified campus ground coordinates, nearby OpenAQ monitoring stations, ground-to-station distance connectors (km), and observation freshness tiers."
        actions={
          <>
            {selectedGround && (
              <ButtonLink
                to={`/recommendations?groundIds=${encodeURIComponent(selectedGround.groundId)}`}
                variant="primary"
                size="sm"
              >
                <Compass className="h-4 w-4" aria-hidden="true" />
                <span>Audit Trail</span>
              </ButtonLink>
            )}
            <Button
              variant="secondary"
              size="sm"
              onClick={() => {
                groundsQuery.refetch();
                stationsQuery.refetch();
              }}
            >
              <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Refresh</span>
            </Button>
          </>
        }
      />

      {invalidGroundNotice && (
        <div
          role="status"
          className="rounded-lg border border-amber-300 bg-amber-50 px-4 py-2.5 text-xs font-medium text-amber-950"
        >
          {invalidGroundNotice}
        </div>
      )}

      {groundsQuery.loading && !groundsQuery.data && (
        <LoadingCard message="Loading campus ground coordinates from /v1/grounds..." />
      )}

      {groundsQuery.error && (
        <ErrorStateCard
          title="Unable to load campus grounds for the map"
          error={groundsQuery.error}
          onRetry={groundsQuery.refetch}
        />
      )}

      {groundsQuery.data && grounds.length === 0 && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <div className="lg:col-span-9">
            <EmptyStateCard
              title="No verified ground coordinates available yet"
              description="Clear Air Window only plots verified coordinates returned by /v1/grounds and /v1/grounds/{id}/stations — no placeholder locations are invented. Register or seed campus grounds in Admin & Operations to view the map."
              action={
                <ButtonLink to="/admin" variant="primary" size="sm">
                  <PlusCircle className="h-4 w-4" aria-hidden="true" />
                  <span>Open Admin &amp; Operations</span>
                </ButtonLink>
              }
            />
          </div>
          <div className="lg:col-span-3">
            <MapLegend />
          </div>
        </div>
      )}

      {groundsQuery.data && grounds.length > 0 && (
        <>
          <div className="flex flex-col gap-3 rounded-xl border border-stone-border bg-surface p-4 shadow-[0_1px_2px_rgba(20,58,47,0.04)] sm:flex-row sm:flex-wrap sm:items-center sm:justify-between">
            <div className="flex min-w-0 w-full flex-col gap-3 sm:w-auto sm:flex-row sm:flex-wrap sm:items-center">
              <label className="flex min-w-0 w-full flex-col gap-1.5 text-xs font-semibold text-ink-700 sm:w-auto sm:flex-row sm:items-center sm:gap-2">
                <span className="shrink-0">Focus Ground:</span>
                <select
                  value={selectedGroundId}
                  onChange={(e) => handleSelectGround(e.target.value)}
                  className="min-h-[40px] w-full min-w-0 max-w-full rounded-lg border border-stone-strong bg-surface px-3 py-2 text-xs font-medium text-ink-900 focus:border-forest-800 focus:outline-none sm:min-h-0 sm:w-auto sm:max-w-[340px] sm:py-1.5"
                >
                  {grounds.map((g) => (
                    <option key={g.groundId} value={g.groundId}>
                      {g.name} ({g.city})
                    </option>
                  ))}
                </select>
              </label>

              <div
                role="group"
                aria-label="Station search radius"
                className="flex flex-wrap items-center gap-1.5 text-xs font-semibold text-ink-700"
              >
                <span>Radius:</span>
                {RADIUS_OPTIONS.map((km) => (
                  <button
                    key={km}
                    type="button"
                    onClick={() => setRadiusKm(km)}
                    aria-pressed={radiusKm === km}
                    className={`min-h-[38px] rounded-lg border px-3 py-1.5 text-xs font-semibold transition-colors sm:min-h-0 sm:px-2.5 sm:py-1 ${
                      radiusKm === km
                        ? "border-forest-800 bg-forest-800 text-white"
                        : "border-stone-border bg-canvas/80 text-ink-700 hover:bg-surface-muted"
                    }`}
                  >
                    {km} km
                  </button>
                ))}
              </div>
            </div>

            <label className="inline-flex items-center gap-2 text-xs font-medium text-ink-700">
              <input
                type="checkbox"
                checked={showAllGrounds}
                onChange={(e) => setShowAllGrounds(e.target.checked)}
                className="h-4 w-4 rounded border-stone-strong accent-forest-800"
              />
              Show all registered grounds
            </label>
          </div>

          {stationsQuery.error && (
            <ErrorStateCard
              title="Unable to load nearby monitoring stations"
              error={stationsQuery.error}
              onRetry={stationsQuery.refetch}
            />
          )}

          <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
            <div className="lg:col-span-9">
              <CampusAirMap
                grounds={grounds}
                selectedGround={selectedGround}
                stations={stations}
                showAllGrounds={showAllGrounds}
                onSelectGround={handleSelectGround}
              />
            </div>

            <div className="space-y-4 lg:col-span-3">
              <MapLegend />

              {selectedGround && (
                <div className="rounded-xl border border-stone-border bg-surface p-4 text-xs shadow-[0_1px_2px_rgba(20,58,47,0.04)]">
                  <p className="font-display font-bold text-ink-900">
                    {selectedGround.name}
                  </p>
                  <p className="mt-0.5 text-ink-500">
                    {selectedGround.city} ·{" "}
                    <span className="font-mono text-[11px]">
                      {selectedGround.lat.toFixed(4)},{" "}
                      {selectedGround.lon.toFixed(4)}
                    </span>
                  </p>
                  <p className="mt-2 text-ink-700">
                    {stationsQuery.loading
                      ? `Searching stations within ${radiusKm} km...`
                      : `${stations.length} monitoring station(s) found within ${radiusKm} km.`}
                  </p>
                </div>
              )}
            </div>
          </div>

          {selectedGround && (
            <section className="rounded-xl border border-stone-border bg-surface p-5 shadow-[0_1px_2px_rgba(20,58,47,0.04)]">
              <h2 className="font-display text-sm font-bold text-ink-900">
                Nearby Monitoring Stations — {selectedGround.name} (≤ {radiusKm}{" "}
                km)
              </h2>

              {stationsQuery.loading ? (
                <p className="mt-3 text-xs text-ink-500">
                  Loading station records...
                </p>
              ) : stations.length === 0 ? (
                <p className="mt-3 rounded-lg border border-dashed border-stone-strong bg-canvas/70 p-4 text-xs text-ink-600">
                  No monitoring stations were returned within {radiusKm} km of{" "}
                  <strong>{selectedGround.name}</strong>. Try increasing the
                  radius or verify that ingestion has bound nearby OpenAQ
                  stations.
                </p>
              ) : (
                <div className="mt-3 overflow-x-auto">
                  <table className="min-w-full divide-y divide-stone-border text-left text-xs">
                    <thead className="bg-surface-muted/70 font-semibold uppercase tracking-wide text-ink-600">
                      <tr>
                        <th scope="col" className="px-3 py-2.5">Station</th>
                        <th scope="col" className="px-3 py-2.5">Type</th>
                        <th scope="col" className="px-3 py-2.5">Distance</th>
                        <th scope="col" className="px-3 py-2.5">PM2.5</th>
                        <th scope="col" className="px-3 py-2.5">Freshness</th>
                        <th scope="col" className="px-3 py-2.5">Observed / Ingested</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-stone-border/70 bg-surface text-ink-700">
                      {stations.map((st) => (
                        <tr key={st.stationId}>
                          <td className="px-3 py-2.5">
                            <p className="font-semibold text-ink-900">
                              {st.name || st.stationId}
                            </p>
                            <p className="text-[11px] text-ink-500">
                              {st.provider}
                              {st.owner ? ` · ${st.owner}` : ""}
                            </p>
                          </td>
                          <td className="px-3 py-2.5 whitespace-nowrap">
                            {st.isMonitor ? "Reference Monitor" : "Sensor"}
                          </td>
                          <td className="font-mono px-3 py-2.5 whitespace-nowrap tabular-nums">
                            {formatDistanceKm(st.distanceKm)}
                          </td>
                          <td className="font-mono px-3 py-2.5 font-semibold whitespace-nowrap text-ink-900 tabular-nums">
                            {formatPm25(st.latestReadings?.pm25)}
                          </td>
                          <td className="px-3 py-2.5 whitespace-nowrap">
                            <div className="space-y-1">
                              <FreshnessBadge
                                tier={st.freshnessTier}
                                sourceType="ground_station"
                                observedAtUtc={st.observedAtUtc}
                              />
                              <p className="font-mono text-[11px] text-ink-500 tabular-nums">
                                {formatAgeMinutes(st.ageMins)}
                              </p>
                            </div>
                          </td>
                          <td className="font-mono px-3 py-2.5 whitespace-nowrap text-[11px] tabular-nums">
                            <p>Obs: {formatIstDateTime(st.observedAtUtc)}</p>
                            <p className="text-ink-500">
                              Ing: {formatIstDateTime(st.ingestedAtUtc)}
                            </p>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </section>
          )}
        </>
      )}
    </div>
  );
}
