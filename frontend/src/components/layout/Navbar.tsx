import { useEffect, useState } from "react";
import { Link, NavLink, useLocation } from "react-router-dom";
import {
  ArrowRight,
  BarChart3,
  BookOpen,
  Compass,
  GitCompare,
  LayoutDashboard,
  MapPin,
  Menu,
  ShieldAlert,
  X,
} from "lucide-react";
import { BrandLogo } from "../common/BrandLogo";
import { ButtonLink } from "../common/Button";
import { WORKSPACE_ROUTES } from "../../lib/siteLinks";

const MAIN_NAV_ITEMS = [
  { to: "/", label: "Home", end: true },
  { to: "/features", label: "Features", end: false },
  { to: "/about", label: "About Us", end: false },
  { to: "/contact", label: "Contact & Support", end: false },
] as const;

const WORKSPACE_QUICK_LINKS = [
  { to: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
  { to: "/compare", label: "Ground Comparison", icon: GitCompare },
  { to: "/map", label: "Interactive Map", icon: MapPin },
  { to: "/analytics", label: "Analytics", icon: BarChart3 },
  { to: "/recommendations", label: "Recommendations", icon: Compass },
  { to: "/methodology", label: "Methodology", icon: BookOpen },
  { to: "/admin", label: "Admin & Operations", icon: ShieldAlert },
] as const;

export function Navbar() {
  const [mobileOpen, setMobileOpen] = useState(false);
  const { pathname } = useLocation();

  const isInWorkspace = WORKSPACE_ROUTES.some(
    (route) => pathname === route || pathname.startsWith(`${route}/`),
  );

  useEffect(() => {
    if (!mobileOpen) {
      return;
    }
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setMobileOpen(false);
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [mobileOpen]);

  return (
    <header className="sticky top-0 z-40 border-b border-stone-border bg-surface/95 backdrop-blur-xs">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-3 px-4 sm:px-6 lg:gap-4 lg:px-8">
        <Link
          to="/"
          onClick={() => setMobileOpen(false)}
          aria-label="Clear Air Window Home"
          className="shrink-0 rounded-lg py-1"
        >
          <BrandLogo
            variant="light"
            size="md"
            showWordmark
            showTagline
            taglineClassName="hidden lg:block"
          />
        </Link>

        <nav
          aria-label="Main Navigation"
          className="hidden items-center gap-1 md:flex"
        >
          {MAIN_NAV_ITEMS.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              className={({ isActive }) =>
                `whitespace-nowrap rounded-lg px-2.5 py-2 text-sm font-medium transition-colors duration-150 lg:px-3.5 ${
                  isActive
                    ? "bg-sage-100 text-forest-900 font-semibold"
                    : "text-ink-600 hover:bg-surface-muted/70 hover:text-ink-900"
                }`
              }
            >
              {item.label}
            </NavLink>
          ))}
        </nav>

        <div className="hidden shrink-0 items-center gap-2.5 md:flex">
          <ButtonLink
            to="/dashboard"
            variant={isInWorkspace ? "secondary" : "primary"}
            size="sm"
            className="whitespace-nowrap"
          >
            <LayoutDashboard className="h-3.5 w-3.5" aria-hidden="true" />
            <span className="lg:hidden">
              {isInWorkspace ? "Workspace" : "Dashboard"}
            </span>
            <span className="hidden lg:inline">
              {isInWorkspace ? "Live Workspace" : "Explore Dashboard"}
            </span>
            {!isInWorkspace && (
              <ArrowRight className="hidden h-3.5 w-3.5 lg:inline" aria-hidden="true" />
            )}
          </ButtonLink>
        </div>

        <div className="flex items-center gap-2 md:hidden">
          <ButtonLink
            to="/dashboard"
            variant="primary"
            size="sm"
            onClick={() => setMobileOpen(false)}
          >
            Dashboard
          </ButtonLink>
          <button
            type="button"
            onClick={() => setMobileOpen((prev) => !prev)}
            aria-expanded={mobileOpen}
            aria-controls="mobile-site-nav"
            aria-label={mobileOpen ? "Close menu" : "Open menu"}
            className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-stone-border bg-surface text-ink-700 transition hover:bg-surface-muted/70"
          >
            {mobileOpen ? (
              <X className="h-5 w-5" aria-hidden="true" />
            ) : (
              <Menu className="h-5 w-5" aria-hidden="true" />
            )}
          </button>
        </div>
      </div>

      {mobileOpen && (
        <nav
          id="mobile-site-nav"
          aria-label="Mobile Navigation"
          className="border-t border-stone-border bg-surface px-4 py-4 md:hidden"
        >
          <div className="space-y-4">
            <div className="space-y-1">
              <p className="px-3 text-[11px] font-semibold uppercase tracking-[0.12em] text-ink-500">
                Navigation
              </p>
              {MAIN_NAV_ITEMS.map((item) => (
                <NavLink
                  key={item.to}
                  to={item.to}
                  end={item.end}
                  onClick={() => setMobileOpen(false)}
                  className={({ isActive }) =>
                    `block rounded-lg px-3 py-2.5 text-sm font-medium transition ${
                      isActive
                        ? "bg-sage-100 text-forest-900 font-semibold"
                        : "text-ink-700 hover:bg-surface-muted/70"
                    }`
                  }
                >
                  {item.label}
                </NavLink>
              ))}
            </div>

            <div className="space-y-1 border-t border-stone-border pt-3">
              <p className="px-3 text-[11px] font-semibold uppercase tracking-[0.12em] text-ink-500">
                Live Platform Tools
              </p>
              {WORKSPACE_QUICK_LINKS.map((item) => {
                const Icon = item.icon;
                return (
                  <NavLink
                    key={item.to}
                    to={item.to}
                    onClick={() => setMobileOpen(false)}
                    className={({ isActive }) =>
                      `flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm font-medium transition ${
                        isActive
                          ? "bg-sage-100 text-forest-900 font-semibold"
                          : "text-ink-700 hover:bg-surface-muted/70"
                      }`
                    }
                  >
                    <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                    <span>{item.label}</span>
                  </NavLink>
                );
              })}
            </div>
          </div>
        </nav>
      )}
    </header>
  );
}
