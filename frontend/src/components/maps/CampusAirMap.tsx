import { useEffect, useMemo } from "react";
import { Link } from "react-router-dom";
import "leaflet/dist/leaflet.css";
import L from "leaflet";
import {
  CircleMarker,
  MapContainer,
  Polyline,
  Popup,
  TileLayer,
  Tooltip,
  useMap,
} from "react-leaflet";
import type { FreshnessTier, GroundItem, StationInfo } from "../../types/api";
import {
  formatAgeMinutes,
  formatDistanceKm,
  formatIstDateTime,
  formatPm25,
} from "../../lib/format";
import {
  describeFreshnessBadge,
  describeObservationTimestamp,
  describeSourceShortLabel,
} from "../../lib/freshness";

interface CampusAirMapProps {
  grounds: GroundItem[];
  selectedGround: GroundItem | null;
  stations: StationInfo[];
  showAllGrounds: boolean;
  onSelectGround: (groundId: string) => void;
}

const FRESHNESS_COLORS: Record<FreshnessTier, string> = {
  VERY_FRESH: "#174035",
  FRESH: "#2b6a58",
  AGING: "#245b7a",
  STALE: "#d97706",
  EXPIRED: "#687570",
};

function isValidCoord(lat: number, lon: number): boolean {
  return (
    Number.isFinite(lat) &&
    Number.isFinite(lon) &&
    lat >= -90 &&
    lat <= 90 &&
    lon >= -180 &&
    lon <= 180
  );
}

interface FitBoundsProps {
  points: [number, number][];
}

function FitMapBounds({ points }: FitBoundsProps) {
  const map = useMap();

  useEffect(() => {
    if (points.length === 0) {
      return;
    }
    if (points.length === 1) {
      const only = points[0];
      if (only) {
        map.setView(only, 13, { animate: true });
      }
      return;
    }
    const bounds = L.latLngBounds(points);
    map.fitBounds(bounds, { padding: [48, 48], maxZoom: 14 });
  }, [map, points]);

  return null;
}

export function CampusAirMap({
  grounds,
  selectedGround,
  stations,
  showAllGrounds,
  onSelectGround,
}: CampusAirMapProps) {
  const visibleGrounds = useMemo(() => {
    const list = showAllGrounds
      ? grounds
      : selectedGround
        ? [selectedGround]
        : [];
    return list.filter((g) => isValidCoord(g.lat, g.lon));
  }, [grounds, selectedGround, showAllGrounds]);

  const validStations = useMemo(
    () => stations.filter((s) => isValidCoord(s.lat, s.lon)),
    [stations],
  );

  const boundPoints = useMemo<[number, number][]>(() => {
    const pts: [number, number][] = [];
    if (selectedGround && isValidCoord(selectedGround.lat, selectedGround.lon)) {
      pts.push([selectedGround.lat, selectedGround.lon]);
    }
    for (const s of validStations) {
      pts.push([s.lat, s.lon]);
    }
    if (pts.length === 0) {
      for (const g of visibleGrounds) {
        pts.push([g.lat, g.lon]);
      }
    }
    return pts;
  }, [selectedGround, validStations, visibleGrounds]);

  const initialCenter = boundPoints[0];
  if (!initialCenter) {
    return null;
  }

  return (
    <div className="overflow-hidden rounded-xl border border-stone-border bg-surface shadow-[0_1px_2px_rgba(20,58,47,0.04)]">
      <div className="h-[380px] w-full sm:h-[480px] lg:h-[540px]">
        <MapContainer
          center={initialCenter}
          zoom={12}
          scrollWheelZoom
          zoomControl
          className="h-full w-full"
        >
          <TileLayer
            attribution='&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer">OpenStreetMap</a> contributors'
            url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
          />

          <FitMapBounds points={boundPoints} />

          {/* Connectors between selected ground and its nearby stations */}
          {selectedGround &&
            isValidCoord(selectedGround.lat, selectedGround.lon) &&
            validStations.map((station) => (
              <Polyline
                key={`link-${selectedGround.groundId}-${station.stationId}`}
                positions={[
                  [selectedGround.lat, selectedGround.lon],
                  [station.lat, station.lon],
                ]}
                pathOptions={{
                  color: "#245b7a",
                  weight: 2,
                  dashArray: "6 6",
                  opacity: 0.85,
                }}
              >
                <Tooltip sticky direction="top" opacity={0.95}>
                  <span className="text-xs font-semibold">
                    {formatDistanceKm(station.distanceKm)} to{" "}
                    {station.name || station.stationId}
                  </span>
                </Tooltip>
              </Polyline>
            ))}

          {/* Monitoring Station Markers */}
          {validStations.map((station) => {
            const fillColor = FRESHNESS_COLORS[station.freshnessTier];
            return (
              <CircleMarker
                key={`station-${station.stationId}`}
                center={[station.lat, station.lon]}
                radius={8}
                pathOptions={{
                  color: "#18201d",
                  weight: station.isMonitor ? 2 : 1.5,
                  dashArray: station.isMonitor ? undefined : "3 3",
                  fillColor,
                  fillOpacity: 0.92,
                }}
              >
                <Popup>
                  <div className="min-w-[210px] space-y-1.5 text-xs text-ink-900">
                    <div>
                      <p className="font-bold text-ink-900">
                        {station.name || station.stationId}
                      </p>
                      <p className="text-[11px] text-ink-500">
                        {station.provider}
                        {station.owner ? ` · ${station.owner}` : ""}
                      </p>
                    </div>
                    <p className="font-medium">
                      Type:{" "}
                      {station.isMonitor
                        ? "Reference Monitor"
                        : "Stationary Sensor"}
                    </p>
                    <p>
                      Distance:{" "}
                      <strong>{formatDistanceKm(station.distanceKm)}</strong>
                    </p>
                    <p>
                      PM2.5:{" "}
                      <strong>
                        {formatPm25(station.latestReadings?.pm25)}
                      </strong>
                      {station.latestReadings?.pm10 !== null &&
                      station.latestReadings?.pm10 !== undefined
                        ? ` · PM10: ${formatPm25(station.latestReadings.pm10)}`
                        : ""}
                    </p>
                    <p>
                      Freshness:{" "}
                      <strong>
                        {
                          describeFreshnessBadge(
                            station.freshnessTier,
                            "ground_station",
                            station.observedAtUtc,
                          ).label
                        }
                      </strong>{" "}
                      ({formatAgeMinutes(station.ageMins)})
                    </p>
                    <div className="border-t border-stone-border pt-1 text-[11px] text-ink-600">
                      <p>
                        Station Observed:{" "}
                        {formatIstDateTime(station.observedAtUtc)}
                      </p>
                      <p>Ingested: {formatIstDateTime(station.ingestedAtUtc)}</p>
                      <p className="font-mono text-[10px]">
                        {station.lat.toFixed(4)}, {station.lon.toFixed(4)}
                      </p>
                    </div>
                  </div>
                </Popup>
              </CircleMarker>
            );
          })}

          {/* Campus Ground Markers */}
          {visibleGrounds.map((ground) => {
            const isSelected = selectedGround?.groundId === ground.groundId;
            const snap = ground.latestSnapshot;
            const snapTimestamp = snap
              ? describeObservationTimestamp({
                  sourceType: snap.sourceType,
                  observedAtUtc: snap.observedAtUtc,
                })
              : null;
            return (
              <CircleMarker
                key={`ground-${ground.groundId}`}
                center={[ground.lat, ground.lon]}
                radius={isSelected ? 12 : 9}
                eventHandlers={{
                  click: () => onSelectGround(ground.groundId),
                }}
                pathOptions={{
                  color: isSelected ? "#0f2a22" : "#4a5652",
                  weight: isSelected ? 3 : 2,
                  fillColor: isSelected ? "#2b6a58" : "#cbc6ba",
                  fillOpacity: 0.95,
                }}
              >
                <Popup>
                  <div className="min-w-[210px] space-y-1.5 text-xs text-ink-900">
                    <div>
                      <p className="font-bold text-ink-900">{ground.name}</p>
                      <p className="text-[11px] text-ink-500">
                        {ground.city} · {ground.surface} ·{" "}
                        <span className="font-mono">{ground.groundId}</span>
                      </p>
                    </div>
                    {snap && snapTimestamp ? (
                      <>
                        <p>
                          PM2.5:{" "}
                          <strong>{formatPm25(snap.estimatedPm25)}</strong> (
                          {snap.indicativeCpcbBand.band}, indicative CPCB)
                        </p>
                        <p>
                          Confidence:{" "}
                          <strong>
                            {snap.confidenceBand} ({snap.confidenceScore}/100)
                          </strong>
                        </p>
                        <p className="text-[11px] text-ink-600">
                          Source:{" "}
                          <strong>
                            {describeSourceShortLabel(snap.sourceType)}
                          </strong>
                        </p>
                        <p className="text-[11px] text-ink-600">
                          {snapTimestamp.timestampLabel}:{" "}
                          {snapTimestamp.formattedTimestamp}
                        </p>
                      </>
                    ) : (
                      <p className="text-ink-600">No snapshot ingested yet.</p>
                    )}
                    <p className="font-mono text-[10px] text-ink-500">
                      {ground.lat.toFixed(4)}, {ground.lon.toFixed(4)}
                    </p>
                    <div className="flex flex-wrap gap-3 border-t border-stone-border pt-1.5">
                      <Link
                        to={`/recommendations?groundIds=${encodeURIComponent(ground.groundId)}`}
                        className="font-semibold text-forest-800 underline"
                      >
                        Audit Trail
                      </Link>
                      <Link
                        to={`/analytics?groundId=${encodeURIComponent(ground.groundId)}`}
                        className="font-semibold text-sky-accent underline"
                      >
                        Analytics
                      </Link>
                    </div>
                  </div>
                </Popup>
              </CircleMarker>
            );
          })}
        </MapContainer>
      </div>
    </div>
  );
}
