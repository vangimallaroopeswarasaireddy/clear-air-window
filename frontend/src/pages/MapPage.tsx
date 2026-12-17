import { useEffect, useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { Compass, PlusCircle, RefreshCw } from "lucide-react";
import { getGroundStations } from "../lib/api";
import {
  formatAgeMinutes,
  formatDistanceKm,
  formatIstDateTime,
  formatPm25,
} from "../lib/format";
import { useApiResource } from "../hooks/useApiResource";
import { useGrounds } from "../hooks/useGrounds";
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

  useEffect(() => {
    const first = grounds[0];
    if (!selectedGroundId && first) {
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
    const next = new URLSearchParams(searchParams);
    next.set("groundId", groundId);
    setSearchParams(next, { replace: true });
  };

  const stationsQuery = useApiResource(
    (signal) => getGroundStations(selectedGroundId, radiusKm, signal),
    [selectedGroundId, radiusKm],
    Boolean(selectedGround),
  );

  const stations = stationsQuery.data?.stations ?? [];

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Geospatial Station Coverage"
        title="Interactive Map"
        description="Inspect verified campus ground coordinates, nearby OpenAQ monitoring stations, ground-to-station distance connectors (km), and observation freshness tiers."
        actions={
          <>
            {selectedGround && (
              <Link
                to={`/recommendations?groundIds=${encodeURIComponent(selectedGround.groundId)}`}
                className="inline-flex items-center gap-1.5 rounded-lg bg-teal-700 px-4 py-2 text-xs font-semibold text-white transition hover:bg-teal-800"
              >
                <Compass className="h-4 w-4" aria-hidden="true" />
                Audit Trail
              </Link>
            )}
            <button
              type="button"
              onClick={() => {
                groundsQuery.refetch();
                stationsQuery.refetch();
              }}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-50"
            >
              <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
              Refresh
            </button>
          </>
        }
      />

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
                <Link
                  to="/admin"
                  className="inline-flex items-center gap-1.5 rounded-lg bg-teal-700 px-4 py-2 text-xs font-semibold text-white transition hover:bg-teal-800"
                >
                  <PlusCircle className="h-4 w-4" aria-hidden="true" />
                  Open Admin &amp; Operations
                </Link>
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
          {/* Map Controls */}
          <div className="flex flex-col gap-3 rounded-xl border border-slate-200 bg-white p-4 shadow-xs sm:flex-row sm:flex-wrap sm:items-center sm:justify-between">
            <div className="flex flex-wrap items-center gap-3">
              <label className="flex items-center gap-2 text-xs font-semibold text-slate-700">
                <span>Focus Ground:</span>
                <select
                  value={selectedGroundId}
                  onChange={(e) => handleSelectGround(e.target.value)}
                  className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-900 focus:border-teal-600 focus:outline-none"
                >
                  {grounds.map((g) => (
                    <option key={g.groundId} value={g.groundId}>
                      {g.name} ({g.city})
                    </option>
                  ))}
                </select>
              </label>

              <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-700">
                <span>Radius:</span>
                {RADIUS_OPTIONS.map((km) => (
                  <button
                    key={km}
                    type="button"
                    onClick={() => setRadiusKm(km)}
                    className={`rounded-lg border px-2.5 py-1 text-xs font-semibold transition ${
                      radiusKm === km
                        ? "border-teal-700 bg-teal-700 text-white"
                        : "border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100"
                    }`}
                  >
                    {km} km
                  </button>
                ))}
              </div>
            </div>

            <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-700">
              <input
                type="checkbox"
                checked={showAllGrounds}
                onChange={(e) => setShowAllGrounds(e.target.checked)}
                className="h-4 w-4 rounded border-slate-300 text-teal-700 focus:ring-teal-600"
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
                <div className="rounded-xl border border-slate-200 bg-white p-4 text-xs shadow-xs">
                  <p className="font-bold text-slate-900">
                    {selectedGround.name}
                  </p>
                  <p className="mt-0.5 text-slate-500">
                    {selectedGround.city} ·{" "}
                    <span className="font-mono text-[11px]">
                      {selectedGround.lat.toFixed(4)},{" "}
                      {selectedGround.lon.toFixed(4)}
                    </span>
                  </p>
                  <p className="mt-2 text-slate-700">
                    {stationsQuery.loading
                      ? `Searching stations within ${radiusKm} km...`
                      : `${stations.length} monitoring station(s) found within ${radiusKm} km.`}
                  </p>
                </div>
              )}
            </div>
          </div>

          {/* Nearby Stations List Table (Mobile-Friendly Scrollable) */}
          {selectedGround && (
            <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
              <h2 className="text-sm font-bold text-slate-900">
                Nearby Monitoring Stations — {selectedGround.name} (≤ {radiusKm}{" "}
                km)
              </h2>

              {stationsQuery.loading ? (
                <p className="mt-3 text-xs text-slate-500">
                  Loading station records...
                </p>
              ) : stations.length === 0 ? (
                <p className="mt-3 rounded-lg border border-dashed border-slate-300 bg-slate-50 p-4 text-xs text-slate-600">
                  No monitoring stations were returned within {radiusKm} km of{" "}
                  <strong>{selectedGround.name}</strong>. Try increasing the
                  radius or verify that ingestion has bound nearby OpenAQ
                  stations.
                </p>
              ) : (
                <div className="mt-3 overflow-x-auto">
                  <table className="min-w-full divide-y divide-slate-200 text-left text-xs">
                    <thead className="bg-slate-50 font-semibold uppercase tracking-wide text-slate-600">
                      <tr>
                        <th className="px-3 py-2.5">Station</th>
                        <th className="px-3 py-2.5">Type</th>
                        <th className="px-3 py-2.5">Distance</th>
                        <th className="px-3 py-2.5">PM2.5</th>
                        <th className="px-3 py-2.5">Freshness</th>
                        <th className="px-3 py-2.5">Observed / Ingested</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 bg-white text-slate-700">
                      {stations.map((st) => (
                        <tr key={st.stationId}>
                          <td className="px-3 py-2.5">
                            <p className="font-semibold text-slate-900">
                              {st.name || st.stationId}
                            </p>
                            <p className="text-[11px] text-slate-500">
                              {st.provider}
                              {st.owner ? ` · ${st.owner}` : ""}
                            </p>
                          </td>
                          <td className="px-3 py-2.5 whitespace-nowrap">
                            {st.isMonitor ? "Reference Monitor" : "Sensor"}
                          </td>
                          <td className="px-3 py-2.5 whitespace-nowrap tabular-nums">
                            {formatDistanceKm(st.distanceKm)}
                          </td>
                          <td className="px-3 py-2.5 font-semibold whitespace-nowrap tabular-nums">
                            {formatPm25(st.latestReadings?.pm25)}
                          </td>
                          <td className="px-3 py-2.5 whitespace-nowrap">
                            <div className="space-y-1">
                              <FreshnessBadge tier={st.freshnessTier} />
                              <p className="text-[11px] text-slate-500 tabular-nums">
                                {formatAgeMinutes(st.ageMins)}
                              </p>
                            </div>
                          </td>
                          <td className="px-3 py-2.5 whitespace-nowrap text-[11px] tabular-nums">
                            <p>Obs: {formatIstDateTime(st.observedAtUtc)}</p>
                            <p className="text-slate-500">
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
