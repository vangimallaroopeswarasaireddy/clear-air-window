/**
 * Verified project external URLs and upstream attribution links.
 * Every destination here is grounded in README.md and repository metadata.
 */

export const SITE_LINKS = {
  githubRepo:
    "https://github.com/vangimallaroopeswarasaireddy/clear-air-window",
  githubIssues:
    "https://github.com/vangimallaroopeswarasaireddy/clear-air-window/issues",
  developerProfile:
    "https://github.com/vangimallaroopeswarasaireddy/clear-air-window/graphs/contributors",
  openAqDocs: "https://docs.openaq.org/using-the-api/rate-limits",
  openMeteoDocs: "https://open-meteo.com/en/docs/air-quality-api",
  openMeteoPricing: "https://open-meteo.com/en/pricing",
  openStreetMapCopyright: "https://www.openstreetmap.org/copyright",
  lucideSite: "https://lucide.dev/",
} as const;

export const WORKSPACE_ROUTES = [
  "/dashboard",
  "/compare",
  "/map",
  "/analytics",
  "/recommendations",
  "/methodology",
  "/admin",
] as const;
