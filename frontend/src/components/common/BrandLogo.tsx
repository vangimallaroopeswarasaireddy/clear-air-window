interface BrandLogoProps {
  variant?: "light" | "dark";
  size?: "sm" | "md" | "lg";
  showWordmark?: boolean;
  showTagline?: boolean;
  taglineClassName?: string;
}

const MARK_SIZES = {
  sm: "h-8 w-8",
  md: "h-9 w-9",
  lg: "h-11 w-11",
} as const;

const WORDMARK_SIZES = {
  sm: "text-sm",
  md: "text-[15px] sm:text-base",
  lg: "text-lg",
} as const;

/**
 * Original Clear Air Window brand emblem: a standalone open architectural
 * window arch framing a clear sky crown with sweeping fresh-air ribbons
 * flowing cleanly through the right aperture. Adapts cleanly across light
 * surfaces (header, loading states) and dark forest surfaces (footer).
 */
export function BrandLogo({
  variant = "light",
  size = "md",
  showWordmark = true,
  showTagline = false,
  taglineClassName = "",
}: BrandLogoProps) {
  const isDark = variant === "dark";

  return (
    <span className="inline-flex items-center gap-2.5 select-none">
      <svg
        xmlns="http://www.w3.org/2000/svg"
        viewBox="0 0 40 40"
        fill="none"
        aria-hidden="true"
        className={`${MARK_SIZES[size]} shrink-0`}
      >
        {/* Soft luminous glass pane inside the architectural window arch */}
        <path
          d="M7.5 32.5V17A10.5 10.5 0 0 1 28.5 17V32.5H7.5Z"
          fill={isDark ? "#184235" : "#E7F1EC"}
        />
        {/* Subtle clear-sky crown highlight */}
        <path
          d="M8.8 17A9.2 9.2 0 0 1 27.2 17H8.8Z"
          fill={isDark ? "#225648" : "#D9ECF4"}
          fillOpacity={isDark ? "0.75" : "0.68"}
        />
        {/* Open architectural window arch (open on right for airflow) */}
        <path
          d="M28.5 17.6V17A10.5 10.5 0 0 0 7.5 17V32.5H27.5"
          stroke={isDark ? "#E6EFEA" : "#143A2F"}
          strokeWidth="2.8"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        {/* Minimal skylight mullion & clear-sky accent point */}
        <line
          x1="18"
          y1="6.8"
          x2="18"
          y2="12.2"
          stroke={isDark ? "#8FB8A6" : "#618C7D"}
          strokeWidth="1.5"
          strokeLinecap="round"
        />
        <circle
          cx="22.8"
          cy="12.6"
          r="1.9"
          fill={isDark ? "#9BD0E6" : "#245B7A"}
        />
        {/* Sweeping primary fresh-air ribbon gliding through the open window */}
        <path
          d="M12.2 22.8C17.6 17.8 24.4 17.6 35.2 20.0"
          stroke={isDark ? "#8FD0E6" : "#245B7A"}
          strokeWidth="2.9"
          strokeLinecap="round"
        />
        {/* Secondary lower airflow contour */}
        <path
          d="M14.5 27.8C19.6 24.2 26.0 24.1 33.2 25.7"
          stroke={isDark ? "#9AC6B5" : "#2B6A58"}
          strokeWidth="2.3"
          strokeLinecap="round"
        />
      </svg>

      {showWordmark && (
        <span className="leading-tight">
          <span
            className={`font-display block font-bold tracking-tight ${WORDMARK_SIZES[size]} ${
              isDark ? "text-white" : "text-ink-900"
            }`}
          >
            Clear Air{" "}
            <span className={isDark ? "text-sage-200 font-semibold" : "text-forest-700 font-semibold"}>
              Window
            </span>
          </span>
          {showTagline && (
            <span
              className={`block text-[11px] font-medium ${
                isDark ? "text-sage-200/90" : "text-ink-500"
              } ${taglineClassName}`.trim()}
            >
              Environmental Intelligence
            </span>
          )}
        </span>
      )}
    </span>
  );
}
