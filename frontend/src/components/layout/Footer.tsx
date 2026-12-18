import { Link } from "react-router-dom";
import { ArrowUpRight } from "lucide-react";
import { BrandLogo } from "../common/BrandLogo";
import { SITE_LINKS } from "../../lib/siteLinks";

const PLATFORM_LINKS = [
  { to: "/", label: "Home" },
  { to: "/features", label: "Features" },
  { to: "/about", label: "About Us" },
  { to: "/contact", label: "Contact & Support" },
] as const;

const LEGAL_LINKS = [
  { to: "/terms", label: "Terms & Conditions" },
  { to: "/privacy", label: "Privacy Policy" },
  { to: "/credits", label: "Photo Credits" },
] as const;

export function Footer() {
  return (
    <footer className="mt-auto border-t border-forest-800 bg-forest-950 text-sage-100">
      <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 gap-10 md:grid-cols-12">
          {/* Brand Column */}
          <div className="space-y-4 md:col-span-5">
            <Link
              to="/"
              aria-label="Clear Air Window Home"
              className="inline-block rounded-lg"
            >
              <BrandLogo variant="dark" size="md" showWordmark showTagline />
            </Link>
            <p className="max-w-sm text-sm leading-relaxed text-sage-200/90">
              Confidence-aware environmental intelligence helping campuses
              compare outdoor locations and identify more suitable activity
              windows using raw PM2.5 readings, station proximity, and
              observation freshness.
            </p>
            <p className="text-xs leading-relaxed text-sage-200/90">
              Evidence-framed guidance only — never a medical safety guarantee.
            </p>
          </div>

          {/* 3 Structured Navigation Columns */}
          <div className="grid grid-cols-1 gap-8 sm:grid-cols-3 md:col-span-7">
            <div className="space-y-3">
              <h2 className="font-display text-xs font-semibold uppercase tracking-[0.14em] text-sage-200">
                Platform
              </h2>
              <ul className="space-y-2.5 text-sm">
                {PLATFORM_LINKS.map((item) => (
                  <li key={item.to}>
                    <Link
                      to={item.to}
                      className="text-sage-100/85 transition-colors hover:text-white"
                    >
                      {item.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>

            <div className="space-y-3">
              <h2 className="font-display text-xs font-semibold uppercase tracking-[0.14em] text-sage-200">
                Legal
              </h2>
              <ul className="space-y-2.5 text-sm">
                {LEGAL_LINKS.map((item) => (
                  <li key={item.to}>
                    <Link
                      to={item.to}
                      className="text-sage-100/85 transition-colors hover:text-white"
                    >
                      {item.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>

            <div className="space-y-3">
              <h2 className="font-display text-xs font-semibold uppercase tracking-[0.14em] text-sage-200">
                Connect
              </h2>
              <ul className="space-y-2.5 text-sm">
                <li>
                  <a
                    href={SITE_LINKS.githubRepo}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 text-sage-100/85 transition-colors hover:text-white"
                  >
                    <span>GitHub Repository</span>
                    <ArrowUpRight className="h-3.5 w-3.5 opacity-75" aria-hidden="true" />
                  </a>
                </li>
                <li>
                  <Link
                    to="/developers"
                    className="text-sage-100/85 transition-colors hover:text-white"
                  >
                    Developer Profiles
                  </Link>
                </li>
              </ul>
            </div>
          </div>
        </div>

        {/* Bottom Copyright & Verified Upstream Attribution Strip */}
        <div className="mt-10 flex flex-col gap-3 border-t border-forest-800 pt-6 text-xs text-sage-200/90 sm:flex-row sm:items-center sm:justify-between">
          <p>
            © 2026 Clear Air Window. Built for Winter Hacks 2026 · Team{" "}
            <span className="font-mono font-semibold text-white">
              RUDRA-HV5CR8
            </span>
            .
          </p>
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
            <a
              href={SITE_LINKS.openAqDocs}
              target="_blank"
              rel="noopener noreferrer"
              className="transition-colors hover:text-white"
            >
              OpenAQ API v3
            </a>
            <a
              href={SITE_LINKS.openMeteoDocs}
              target="_blank"
              rel="noopener noreferrer"
              className="transition-colors hover:text-white"
            >
              Open-Meteo CAMS (~45 km)
            </a>
            <a
              href={SITE_LINKS.openStreetMapCopyright}
              target="_blank"
              rel="noopener noreferrer"
              className="transition-colors hover:text-white"
            >
              OpenStreetMap
            </a>
            <span>India CPCB (Indicative Bands)</span>
          </div>
        </div>
      </div>
    </footer>
  );
}
