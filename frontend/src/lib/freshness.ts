/**
 * Source-aware freshness and timestamp presentation helpers (CAW-001).
 *
 * Guarantees that:
 * - Genuine physical ground-station observations preserve exact freshness tiers
 *   (VERY_FRESH / FRESH / AGING / STALE / EXPIRED) and relative age formatting.
 * - Open-Meteo CAMS model fallback (~45 km) and model forecast timestamps are
 *   never labelled as physical station observations or fresh station readings,
 *   including when a forecast valid hour is in the future.
 * - Missing or unavailable timestamps are labelled distinctly and honestly.
 */

import type {
  FreshnessTier,
  GroundSnapshotSummary,
  SourceType,
} from "../types/api";
import { formatIstDateTime, formatRelativeAge, parseIsoDate } from "./format";

export type FreshnessBadgeKind =
  | "station"
  | "model_fallback"
  | "model_forecast"
  | "missing_observation"
  | "unavailable";

export interface FreshnessBadgePresentation {
  kind: FreshnessBadgeKind;
  label: string;
  classes: string;
  title: string;
  isFreshStation: boolean;
}

const STATION_TIER_CONFIG: Record<
  FreshnessTier,
  { label: string; classes: string; title: string }
> = {
  VERY_FRESH: {
    label: "Very Fresh (≤30m)",
    classes: "bg-sage-100 text-forest-900 border-sage-200",
    title: "Measured at a physical ground station within the last 30 minutes.",
  },
  FRESH: {
    label: "Fresh (30–60m)",
    classes: "bg-sage-50 text-forest-800 border-sage-200",
    title: "Measured at a physical ground station 30 to 60 minutes ago.",
  },
  AGING: {
    label: "Aging (1–3h)",
    classes: "bg-sky-tint text-sky-accent border-sky-border",
    title: "Measured at a physical ground station 1 to 3 hours ago.",
  },
  STALE: {
    label: "Stale (3–6h)",
    classes: "bg-amber-50 text-amber-900 border-amber-300",
    title: "Measured at a physical ground station 3 to 6 hours ago.",
  },
  EXPIRED: {
    label: "Expired (>6h / None)",
    classes: "bg-surface-muted text-ink-600 border-stone-strong",
    title: "Latest physical ground-station observation is older than 6 hours or unavailable.",
  },
};

export function describeSourceShortLabel(sourceType: SourceType): string {
  switch (sourceType) {
    case "ground_station":
      return "Ground Station (OpenAQ)";
    case "model_forecast":
      return "Model Forecast (CAMS ~45 km)";
    case "model_fallback":
      return "Model Fallback (CAMS ~45 km)";
    case "unavailable":
      return "Source Unavailable";
  }
}

/**
 * Resolves badge text, style, and semantics for an observation/evidence record.
 *
 * When `sourceType` is omitted (e.g. station tables or methodology legends),
 * station freshness tiers are preserved directly. When `sourceType` is
 * `"model_fallback"`, `"model_forecast"`, or `"unavailable"`, station freshness
 * labels like "Very Fresh (<=30m)" are never emitted.
 */
export function describeFreshnessBadge(
  tier: FreshnessTier,
  sourceType: SourceType = "ground_station",
  observedAtUtc?: string | null,
): FreshnessBadgePresentation {
  if (sourceType === "model_fallback") {
    return {
      kind: "model_fallback",
      label: "Model Fallback (No Fresh Station)",
      classes: "bg-amber-50 text-amber-900 border-amber-300",
      title:
        "No fresh nearby ground-station reading is available; displaying Open-Meteo CAMS (~45 km grid) model fallback rather than a local station measurement.",
      isFreshStation: false,
    };
  }

  if (sourceType === "model_forecast") {
    return {
      kind: "model_forecast",
      label: "Model Forecast (Not Station)",
      classes: "bg-sky-tint text-sky-accent border-sky-border",
      title:
        "Open-Meteo CAMS (~45 km grid) forecast output — not a locally measured ground-station observation.",
      isFreshStation: false,
    };
  }

  if (sourceType === "unavailable") {
    return {
      kind: "unavailable",
      label: "No Station Observation",
      classes: "bg-surface-muted text-ink-600 border-stone-strong",
      title:
        "No physical ground-station observation or model fallback is available yet.",
      isFreshStation: false,
    };
  }

  // Genuine ground_station record with an explicitly missing/invalid timestamp.
  if (observedAtUtc !== undefined && parseIsoDate(observedAtUtc) === null) {
    return {
      kind: "missing_observation",
      label: "Missing Observation Time",
      classes: "bg-surface-muted text-ink-600 border-stone-strong",
      title:
        "Station record is missing a usable physical observation timestamp.",
      isFreshStation: false,
    };
  }

  const cfg = STATION_TIER_CONFIG[tier];
  const label =
    tier === "EXPIRED" && observedAtUtc !== undefined
      ? "Expired (>6h)"
      : cfg.label;

  return {
    kind: "station",
    label,
    classes: cfg.classes,
    title: cfg.title,
    isFreshStation: tier === "VERY_FRESH" || tier === "FRESH",
  };
}

export interface ObservationTimestampInput {
  sourceType: SourceType;
  observedAtUtc: string | null | undefined;
  /** Optional backend-computed relative age string (used only for genuine ground_station records). */
  lastReportedAgo?: string | null;
  /** Injectable reference time in epoch milliseconds for deterministic testing. */
  nowMs?: number;
}

export interface ObservationTimestampPresentation {
  sectionHeading: string;
  timestampLabel: string;
  formattedTimestamp: string;
  compactSummary: string;
  provenanceNote: string | null;
  isMeasuredStation: boolean;
}

/**
 * Formats an observation or forecast-valid timestamp according to its actual
 * source so a CAMS model valid hour is never presented as a local station
 * observation time.
 */
export function describeObservationTimestamp({
  sourceType,
  observedAtUtc,
  lastReportedAgo,
  nowMs = Date.now(),
}: ObservationTimestampInput): ObservationTimestampPresentation {
  const parsedDate = parseIsoDate(observedAtUtc);

  if (sourceType === "model_fallback") {
    const formatted = parsedDate
      ? `${formatIstDateTime(observedAtUtc)} (CAMS ~45 km model, not station)`
      : "Unavailable (No model valid hour)";
    const compact = parsedDate
      ? `Model fallback · valid ${formatIstDateTime(observedAtUtc)}`
      : "Model fallback (valid hour unavailable)";

    return {
      sectionHeading: "Model Fallback (No Fresh Station)",
      timestampLabel: "Model Fallback Valid Hour",
      formattedTimestamp: formatted,
      compactSummary: compact,
      provenanceNote:
        "Displayed time is the Open-Meteo CAMS (~45 km grid) forecast valid hour — not a local ground-station measurement.",
      isMeasuredStation: false,
    };
  }

  if (sourceType === "model_forecast") {
    const formatted = parsedDate
      ? `${formatIstDateTime(observedAtUtc)} (CAMS ~45 km forecast, not measured locally)`
      : "Unavailable (No forecast valid hour)";
    const compact = parsedDate
      ? `Forecast · valid ${formatIstDateTime(observedAtUtc)}`
      : "Forecast valid hour unavailable";

    return {
      sectionHeading: "Model Forecast Timing",
      timestampLabel: "Forecast Valid Hour",
      formattedTimestamp: formatted,
      compactSummary: compact,
      provenanceNote:
        "Displayed time is an Open-Meteo CAMS (~45 km grid) forecast valid hour — not a physical station observation.",
      isMeasuredStation: false,
    };
  }

  if (sourceType === "unavailable") {
    return {
      sectionHeading: "Observation Availability",
      timestampLabel: "Station Observation",
      formattedTimestamp: "Unavailable (No observation recorded)",
      compactSummary: "Observation unavailable",
      provenanceNote:
        "No ground-station observation or model fallback is available yet.",
      isMeasuredStation: false,
    };
  }

  // sourceType === "ground_station"
  if (!parsedDate) {
    return {
      sectionHeading: "Station Observation Freshness",
      timestampLabel: "Station Observed",
      formattedTimestamp: "Unavailable (No observation timestamp)",
      compactSummary: "No observation timestamp",
      provenanceNote:
        "Station record has no usable physical observation timestamp.",
      isMeasuredStation: false,
    };
  }

  const relativeAge =
    lastReportedAgo && lastReportedAgo.trim().length > 0
      ? lastReportedAgo.trim()
      : formatRelativeAge(observedAtUtc, nowMs);

  return {
    sectionHeading: "Station Observation Freshness",
    timestampLabel: "Station Observed",
    formattedTimestamp: `${formatIstDateTime(observedAtUtc)} (${relativeAge})`,
    compactSummary: relativeAge,
    provenanceNote: null,
    isMeasuredStation: true,
  };
}

/**
 * Returns true strictly when a snapshot represents a genuine, timestamped
 * physical ground-station measurement within the 60-minute fresh window.
 * Model fallback and model forecast snapshots never count as fresh station readings.
 */
export function isFreshStationSnapshot(
  snapshot:
    | Pick<GroundSnapshotSummary, "sourceType" | "freshnessTier" | "observedAtUtc">
    | null
    | undefined,
): boolean {
  if (!snapshot) {
    return false;
  }
  if (snapshot.sourceType !== "ground_station") {
    return false;
  }
  if (parseIsoDate(snapshot.observedAtUtc) === null) {
    return false;
  }
  return (
    snapshot.freshnessTier === "VERY_FRESH" ||
    snapshot.freshnessTier === "FRESH"
  );
}
