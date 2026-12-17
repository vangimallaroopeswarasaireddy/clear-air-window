/**
 * Strict TypeScript interfaces matching Clear Air Window OpenAPI 3.1 contract
 * (docs/openapi.yaml and backend/api/schemas.py).
 */

export type ConfidenceBand = "HIGH" | "MEDIUM" | "LOW" | "INSUFFICIENT";

export type FreshnessTier =
  | "VERY_FRESH"
  | "FRESH"
  | "AGING"
  | "STALE"
  | "EXPIRED";

export type SourceType =
  | "ground_station"
  | "model_forecast"
  | "model_fallback"
  | "unavailable";

export type VerdictCode = "MORE_FAVOURABLE" | "CAUTION" | "INSUFFICIENT";

export type StorageBackend = "inmemory" | "dynamodb";

export type IngestionStatus = "ok" | "partial" | "failed";

export interface ErrorDetail {
  code: string;
  message: string;
  requestId: string;
}

export interface ErrorResponse {
  error: ErrorDetail;
}

export interface PollutantReadings {
  pm25: number | null;
  pm10: number | null;
  no2: number | null;
  so2: number | null;
  co: number | null;
  o3: number | null;
  units: "ug/m3";
}

export interface IndicativeCpcbBand {
  band: string;
  aqiRange: string;
  scale: "INDIA_CPCB_INDICATIVE";
  isIndicativeEstimate: boolean;
  disclaimer: string;
}

export interface ConfidenceBreakdown {
  proximity: number;
  freshness: number;
  completeness: number;
  reliability: number;
  disagreementPenalty: number;
  activeCaps: string[];
}

export interface SimulationState {
  simulationActive: boolean;
  ageOffsetMins: number;
  staleStationIds: string[];
  bannerText: string | null;
}

export interface SourceAttribution {
  providerId: string;
  displayName: string;
  attributionText: string;
  termsUrl: string | null;
}

export interface ContributorStation {
  stationId: string;
  stationName: string | null;
  provider: string;
  owner: string | null;
  distanceKm: number;
  ageMins: number | null;
  pm25: number | null;
  weightShare: number;
  status: FreshnessTier;
  isMonitor: boolean;
  observedAtUtc: string | null;
  ingestedAtUtc: string | null;
  simulatedStale: boolean;
}

export interface GroundCreateRequest {
  groundId?: string | null;
  name: string;
  city: string;
  lat: number;
  lon: number;
  surface?: string;
  maxRadiusKm?: number;
  active?: boolean;
}

export interface GroundUpdateRequest {
  name?: string | null;
  city?: string | null;
  lat?: number | null;
  lon?: number | null;
  surface?: string | null;
  maxRadiusKm?: number | null;
  active?: boolean | null;
}

export interface GroundSnapshotSummary {
  estimatedPm25: number | null;
  units: "ug/m3";
  confidenceScore: number;
  confidenceBand: ConfidenceBand;
  freshnessTier: FreshnessTier;
  sourceType: SourceType;
  verdict: VerdictCode;
  verdictLabel: string;
  indicativeCpcbBand: IndicativeCpcbBand;
  observedAtUtc: string | null;
  ingestedAtUtc: string | null;
  nearestStationDistanceKm: number | null;
}

export interface GroundItem {
  groundId: string;
  name: string;
  city: string;
  lat: number;
  lon: number;
  surface: string;
  maxRadiusKm: number;
  active: boolean;
  createdAtUtc: string;
  updatedAtUtc: string;
  latestSnapshot: GroundSnapshotSummary | null;
}

export interface GroundListResponse {
  grounds: GroundItem[];
  count: number;
  generatedAtUtc: string;
}

export interface GroundMutationResponse {
  ground: GroundItem;
  nearbyStationsBound: number;
  message: string;
}

export interface HealthResponse {
  status: "ok" | "degraded";
  version: string;
  region: string;
  storageBackend: StorageBackend;
  dynamodbReachable: boolean;
  lastIngestUtc: string | null;
  checkedAtUtc: string;
}

export interface StationInfo {
  stationId: string;
  name: string | null;
  provider: string;
  owner: string | null;
  lat: number;
  lon: number;
  distanceKm: number;
  isMonitor: boolean;
  isMobile: boolean;
  freshnessTier: FreshnessTier;
  observedAtUtc: string | null;
  ingestedAtUtc: string | null;
  ageMins: number | null;
  latestReadings: PollutantReadings | null;
  sourceAttribution: SourceAttribution | null;
}

export interface GroundStationsResponse {
  groundId: string;
  radiusKm: number;
  stations: StationInfo[];
  count: number;
  generatedAtUtc: string;
}

export interface LatestObservationResponse {
  groundId: string;
  estimatedPm25: number | null;
  units: "ug/m3";
  sourceType: SourceType;
  confidenceScore: number;
  confidenceBand: ConfidenceBand;
  freshnessTier: FreshnessTier;
  indicativeCpcbBand: IndicativeCpcbBand;
  observedAtUtc: string | null;
  ingestedAtUtc: string | null;
  lastReportedAgo: string;
  readings: PollutantReadings;
  contributors: ContributorStation[];
  disclosures: string[];
  sourceAttributions: SourceAttribution[];
  simulation: SimulationState;
}

export interface ObservationHistoryPoint {
  stationId: string;
  stationName: string | null;
  provider: string;
  observedAtUtc: string;
  ingestedAtUtc: string;
  pm25: number | null;
  pm10: number | null;
  no2: number | null;
  so2: number | null;
  co: number | null;
  o3: number | null;
  units: "ug/m3";
  anomalyFlags: string[];
}

export interface ObservationHistoryResponse {
  groundId: string;
  hours: number;
  points: ObservationHistoryPoint[];
  count: number;
  hasRealHistory: boolean;
  message: string;
  sourceAttributions: SourceAttribution[];
}

export interface HourlyForecastPoint {
  targetHourUtc: string;
  pm25: number | null;
  pm10: number | null;
  no2: number | null;
  so2: number | null;
  co: number | null;
  o3: number | null;
  units: "ug/m3";
  sourceType: "model_forecast";
  modelName: string;
  modelResKm: number;
  modelRunUtc: string | null;
  indicativeCpcbBand: IndicativeCpcbBand | null;
}

export interface PracticeSlot {
  slotStartUtc: string;
  slotEndUtc: string;
  durationHrs: number;
  meanPm25: number | null;
  maxPm25: number | null;
  indicativeCpcbBand: IndicativeCpcbBand;
  verdict: VerdictCode;
  verdictLabel: string;
  rank: number;
  sourceType: "model_forecast";
  note: string;
}

export interface ForecastWindowsResponse {
  groundId: string;
  hours: number;
  slotLengthHrs: number;
  sourceType: SourceType;
  modelName: string;
  modelResKm: number;
  modelNotice: string;
  hourly: HourlyForecastPoint[];
  rankedSlots: PracticeSlot[];
  sourceAttribution: SourceAttribution | null;
}

export interface ConfidenceDetailResponse {
  groundId: string;
  confidenceScore: number;
  confidenceBand: ConfidenceBand;
  freshnessTier: FreshnessTier;
  sourceType: SourceType;
  observedAtUtc: string | null;
  ingestedAtUtc: string | null;
  breakdown: ConfidenceBreakdown;
  disagreementFlag: boolean;
  disclosures: string[];
  contributors: ContributorStation[];
  simulation: SimulationState;
}

export interface CompareGroundEntry {
  groundId: string;
  groundName: string;
  city: string;
  estimatedPm25: number | null;
  units: "ug/m3";
  confidenceScore: number;
  confidenceBand: ConfidenceBand;
  freshnessTier: FreshnessTier;
  sourceType: SourceType;
  indicativeCpcbBand: IndicativeCpcbBand;
  observedAtUtc: string | null;
  ingestedAtUtc: string | null;
  lastReportedAgo: string;
  reason: string;
  breakdown: ConfidenceBreakdown;
  disagreementFlag: boolean;
  disclosures: string[];
  contributors: ContributorStation[];
}

export interface CompareResponse {
  grounds: CompareGroundEntry[];
  winnerGroundId: string | null;
  verdict: VerdictCode;
  verdictLabel: string;
  summaryReason: string;
  missingDataDisclosures: string[];
  cpcbNote: string;
  simulation: SimulationState;
  generatedAtUtc: string;
}

export interface RecommendationResponse {
  groundIds: string[];
  winnerGroundId: string | null;
  verdict: VerdictCode;
  verdictLabel: string;
  summaryReason: string;
  windowStartUtc: string | null;
  durationHrs: number;
  groundsEvaluated: CompareGroundEntry[];
  missingDataDisclosures: string[];
  cpcbMethodologyNote: string;
  simulation: SimulationState;
  generatedAtUtc: string;
}

export interface IngestionRunRecord {
  runId: string;
  provider: string;
  status: IngestionStatus;
  startedAtUtc: string;
  completedAtUtc: string | null;
  stationsPolled: number;
  recordsWritten: number;
  duplicatesSkipped: number;
  httpErrors: number;
  durationMs: number;
  errorSummary: string | null;
}

export interface ProviderHealthSummary {
  providerId: string;
  displayName: string;
  attributionText: string;
  termsUrl: string | null;
  lastOkUtc: string | null;
  lastErrorUtc: string | null;
}

export interface AdminIngestionStatusResponse {
  runs: IngestionRunRecord[];
  providers: ProviderHealthSummary[];
  totalRunsReturned: number;
  checkedAtUtc: string;
}

export interface SimulationParams {
  staleStationIds?: string[];
  ageOffsetMins?: number;
}
