import { ArrowUpRight } from "lucide-react";
import { PageHeader } from "../components/common/PageHeader";
import { BrandLogo } from "../components/common/BrandLogo";
import { SITE_LINKS } from "../lib/siteLinks";

const CREDITS = [
  {
    category: "Brand Emblem & Hero Illustration",
    asset: "Clear Air Window SVG Logo, Favicon & Atmospheric Window Diagram",
    source: "Original Project Assets (Clear Air Window Frontend Team)",
    license:
      "Created specifically as original inline/static SVG vector assets for Clear Air Window. No external stock photography or third-party company logos are used.",
    href: SITE_LINKS.githubRepo,
    linkLabel: "Inspect SVG assets in repository",
  },
  {
    category: "UI Iconography",
    asset: "Interface & Navigation Icons",
    source: "Lucide Icons (lucide-react)",
    license: "Open-source icon library licensed under the ISC License.",
    href: SITE_LINKS.lucideSite,
    linkLabel: "lucide.dev",
  },
  {
    category: "Map Tiles & Geospatial Attribution",
    asset: "Interactive Map Base Tiles",
    source: "OpenStreetMap Contributors (rendered via Leaflet & React-Leaflet)",
    license:
      "Map data © OpenStreetMap contributors, available under the Open Database License (ODbL). Attribution remains visible on the Leaflet map canvas.",
    href: SITE_LINKS.openStreetMapCopyright,
    linkLabel: "openstreetmap.org/copyright",
  },
  {
    category: "Air-Quality Ground Observations",
    asset: "Monitoring Station Measurements",
    source: "OpenAQ API v3 (and upstream station owners)",
    license:
      "Ground-station air quality observations sourced via OpenAQ v3 with upstream provider/owner attribution preserved per station record.",
    href: SITE_LINKS.openAqDocs,
    linkLabel: "OpenAQ Documentation",
  },
  {
    category: "Atmospheric Model Forecasts",
    asset: "Hourly PM2.5 & Pollutant Forecasts (~45 km grid)",
    source: "Open-Meteo Air Quality API (Copernicus CAMS Global)",
    license:
      "Non-commercial Open-Access tier. Always badged explicitly as model_forecast or model_fallback in the interface.",
    href: SITE_LINKS.openMeteoPricing,
    linkLabel: "Open-Meteo Attribution Terms",
  },
  {
    category: "Typography",
    asset: "Plus Jakarta Sans, DM Sans, IBM Plex Mono",
    source: "Google Fonts",
    license: "Open-source typefaces distributed under the SIL Open Font License.",
    href: "https://fonts.google.com/",
    linkLabel: "fonts.google.com",
  },
] as const;

export function PhotoCreditsPage() {
  return (
    <div className="space-y-8">
      <PageHeader
        eyebrow="Attribution & Assets"
        title="Photo & Asset Credits"
        description="Accurate attribution for all visual assets, icons, typography, map tiles, and upstream environmental data providers used in Clear Air Window."
      />

      <div className="flex flex-col items-start gap-4 rounded-xl border border-stone-border bg-surface p-5 sm:flex-row sm:items-center sm:justify-between">
        <BrandLogo variant="light" size="md" showWordmark showTagline />
        <p className="text-xs text-ink-600">
          Clear Air Window uses original SVG artwork rather than stock
          photography. Every third-party visual and data resource is attributed
          below.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        {CREDITS.map((credit) => (
          <article
            key={credit.category}
            className="flex flex-col justify-between rounded-xl border border-stone-border bg-surface p-5"
          >
            <div className="space-y-2">
              <p className="font-mono text-[11px] font-medium uppercase tracking-wider text-forest-700">
                {credit.category}
              </p>
              <h2 className="font-display text-base font-bold text-ink-900">
                {credit.asset}
              </h2>
              <p className="text-xs font-semibold text-ink-700">
                Source: {credit.source}
              </p>
              <p className="text-xs leading-relaxed text-ink-600">
                {credit.license}
              </p>
            </div>

            <div className="mt-4 border-t border-stone-border pt-3">
              <a
                href={credit.href}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 text-xs font-semibold text-forest-800 hover:underline"
              >
                <span>{credit.linkLabel}</span>
                <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
              </a>
            </div>
          </article>
        ))}
      </div>
    </div>
  );
}
