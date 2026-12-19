/**
 * Formatting helpers for timestamps (preserving observedAtUtc vs ingestedAtUtc),
 * pollutant concentrations (ug/m3), distances (km), and percentages.
 */

const IST_DATE_TIME_FORMATTER = new Intl.DateTimeFormat("en-IN", {
  timeZone: "Asia/Kolkata",
  day: "2-digit",
  month: "short",
  hour: "2-digit",
  minute: "2-digit",
  hour12: true,
});

const IST_TIME_FORMATTER = new Intl.DateTimeFormat("en-IN", {
  timeZone: "Asia/Kolkata",
  hour: "2-digit",
  minute: "2-digit",
  hour12: true,
});

const UTC_DATE_TIME_FORMATTER = new Intl.DateTimeFormat("en-GB", {
  timeZone: "UTC",
  day: "2-digit",
  month: "short",
  hour: "2-digit",
  minute: "2-digit",
  hour12: false,
});

export function parseIsoDate(iso: string | null | undefined): Date | null {
  if (!iso) {
    return null;
  }
  const date = new Date(iso);
  return Number.isNaN(date.getTime()) ? null : date;
}

export function formatIstDateTime(iso: string | null | undefined): string {
  const date = parseIsoDate(iso);
  if (!date) {
    return "Not recorded";
  }
  return `${IST_DATE_TIME_FORMATTER.format(date)} IST`;
}

export function formatUtcDateTime(iso: string | null | undefined): string {
  const date = parseIsoDate(iso);
  if (!date) {
    return "Not recorded";
  }
  return `${UTC_DATE_TIME_FORMATTER.format(date)} UTC`;
}

const IST_DAY_FORMATTER = new Intl.DateTimeFormat("en-IN", {
  timeZone: "Asia/Kolkata",
  day: "2-digit",
  month: "short",
});

export function formatIstTimeRange(
  startIso: string | null | undefined,
  endIso: string | null | undefined,
): string {
  const start = parseIsoDate(startIso);
  const end = parseIsoDate(endIso);
  if (!start || !end) {
    return "Unavailable";
  }
  const startDay = IST_DAY_FORMATTER.format(start);
  const endDay = IST_DAY_FORMATTER.format(end);
  if (startDay !== endDay) {
    return `${startDay}, ${IST_TIME_FORMATTER.format(start)} – ${endDay}, ${IST_TIME_FORMATTER.format(end)} IST`;
  }
  return `${startDay}, ${IST_TIME_FORMATTER.format(start)} – ${IST_TIME_FORMATTER.format(end)} IST`;
}

export function formatRelativeAge(
  iso: string | null | undefined,
  nowMs = Date.now(),
): string {
  const date = parseIsoDate(iso);
  if (!date) {
    return "No observation timestamp";
  }
  const rawDiffMins = (nowMs - date.getTime()) / 60000;
  // Match backend/core/freshness.py: strictly < -5.0 minutes is flagged as future.
  if (rawDiffMins < -5) {
    return "Timestamp in future (flagged)";
  }
  const diffMins = Math.round(rawDiffMins);
  if (diffMins <= 1) {
    return "Just now";
  }
  if (diffMins < 60) {
    return `${diffMins} mins ago`;
  }
  const hours = Math.floor(diffMins / 60);
  const remMins = diffMins % 60;
  if (hours < 24) {
    return remMins > 0 ? `${hours}h ${remMins}m ago` : `${hours}h ago`;
  }
  const days = Math.floor(hours / 24);
  return `${days}d ${hours % 24}h ago`;
}

export function formatAgeMinutes(ageMins: number | null | undefined): string {
  if (ageMins === null || ageMins === undefined || !Number.isFinite(ageMins)) {
    return "Unknown age";
  }
  const rounded = Math.max(0, Math.round(ageMins));
  if (rounded < 60) {
    return `${rounded} min`;
  }
  const hours = Math.floor(rounded / 60);
  const mins = rounded % 60;
  return mins > 0 ? `${hours}h ${mins}m` : `${hours}h`;
}

export function formatPm25(value: number | null | undefined): string {
  if (
    value === null ||
    value === undefined ||
    !Number.isFinite(value) ||
    value < 0
  ) {
    return "—";
  }
  return `${value.toFixed(1)} µg/m³`;
}

export function formatConcentration(value: number | null | undefined): string {
  return formatPm25(value);
}

export function formatDistanceKm(km: number | null | undefined): string {
  if (km === null || km === undefined || !Number.isFinite(km)) {
    return "No station";
  }
  return `${km.toFixed(1)} km`;
}

export function formatWeightPercent(weightShare: number): string {
  if (!Number.isFinite(weightShare)) {
    return "0%";
  }
  return `${Math.round(weightShare * 100)}%`;
}

export function formatDurationMs(ms: number): string {
  if (!Number.isFinite(ms) || ms < 0) {
    return "—";
  }
  if (ms < 1000) {
    return `${Math.round(ms)} ms`;
  }
  return `${(ms / 1000).toFixed(2)} s`;
}
