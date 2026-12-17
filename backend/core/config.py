"""Every tunable number used by the scoring engine, in one place.

Change a rule here and nowhere else. Values follow README section 6.
"""

from __future__ import annotations

# --- Factor weights (maximum points) ---
PROXIMITY_MAX = 35.0
FRESHNESS_MAX = 35.0
COMPLETENESS_MAX = 15.0
DISAGREEMENT_MAX = 15.0

# --- Piecewise-linear curves: (input, share of maximum points) ---
PROXIMITY_CURVE_KM = ((1.0, 1.00), (5.0, 0.80), (15.0, 0.35), (25.0, 0.10), (50.0, 0.0))
FRESHNESS_CURVE_MIN = ((30.0, 1.00), (60.0, 0.85), (180.0, 0.40), (360.0, 0.10))

# --- Freshness tiers (upper bound in minutes, inclusive) ---
VERY_FRESH_MAX_MIN = 30.0
FRESH_MAX_MIN = 60.0
AGING_MAX_MIN = 180.0
STALE_MAX_MIN = 360.0
FUTURE_TOLERANCE_MIN = 5.0

# --- Completeness points ---
PM25_POINTS = 7.0
PM10_POINTS = 3.0
GAS_POINTS = 1.25

# --- Source reliability points ---
RELIABILITY_REFERENCE = 15.0
RELIABILITY_NON_REFERENCE = 9.0
RELIABILITY_MODEL = 6.0
RELIABILITY_UNVERIFIED = 3.0

# --- Disagreement between nearby fresh stations ---
DISAGREEMENT_MAX_AGE_MIN = 180.0
DISAGREEMENT_MAX_DISTANCE_KM = 15.0
DISAGREEMENT_MIN_SPREAD = 25.0
DISAGREEMENT_MIN_RELATIVE = 0.35
DISAGREEMENT_MEAN_FLOOR = 10.0
DISAGREEMENT_FLAG_POINTS = 5.0

# --- Hard caps ---
CAP_MISSING_TIMESTAMP = 20
CAP_MISSING_PM = 25
CAP_EXPIRED = 35
CAP_MODEL_FALLBACK = 35

# --- Confidence bands (lower bound, inclusive) ---
HIGH_MIN = 75
MEDIUM_MIN = 50
LOW_MIN = 25

# --- Weighted PM2.5 estimate: 1 / (d + offset)^2 * exp(-age / decay) ---
MAX_STATION_DISTANCE_KM = 50.0
WEIGHT_DISTANCE_OFFSET_KM = 0.5
WEIGHT_AGE_DECAY_MIN = 120.0

# --- Recommendation rules ---
WINNER_MIN_CONFIDENCE = 50
PM25_MEANINGFUL_DELTA = 10.0
PM25_MEANINGFUL_RELATIVE = 0.15
CONFIDENCE_TRAP_GAP = 20
CONFIDENCE_TIEBREAK_GAP = 15

# --- Simulation ---
DEFAULT_STALE_OFFSET_MIN = 240

# --- Practice windows (India has a single fixed UTC+5:30 offset) ---
LOCAL_UTC_OFFSET_MIN = 330
PRACTICE_EARLIEST_LOCAL_HOUR = 5
PRACTICE_LATEST_LOCAL_HOUR = 21
