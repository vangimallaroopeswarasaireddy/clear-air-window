import { NavLink, useLocation } from "react-router-dom";
import {
  BarChart3,
  BookOpen,
  Compass,
  GitCompare,
  LayoutDashboard,
  MapPin,
  ShieldAlert,
} from "lucide-react";
import { WORKSPACE_ROUTES } from "../../lib/siteLinks";

const WORKSPACE_TABS = [
  { to: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
  { to: "/compare", label: "Compare", icon: GitCompare },
  { to: "/map", label: "Map", icon: MapPin },
  { to: "/analytics", label: "Analytics", icon: BarChart3 },
  { to: "/recommendations", label: "Recommendations", icon: Compass },
  { to: "/methodology", label: "Methodology", icon: BookOpen },
  { to: "/admin", label: "Admin", icon: ShieldAlert },
] as const;

/**
 * Secondary workspace navigation displayed on live monitoring and analysis routes
 * so all 7 operational tools remain 1 click away without crowding the main navbar.
 */
export function WorkspaceNav() {
  const { pathname } = useLocation();

  const visible = WORKSPACE_ROUTES.some(
    (route) => pathname === route || pathname.startsWith(`${route}/`),
  );

  if (!visible) {
    return null;
  }

  return (
    <div className="border-b border-stone-border bg-surface-muted/65">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <nav
          aria-label="Platform Workspace Navigation"
          className="no-scrollbar flex items-center gap-0.5 overflow-x-auto py-2 lg:gap-1"
        >
          {WORKSPACE_TABS.map((tab) => {
            const Icon = tab.icon;
            return (
              <NavLink
                key={tab.to}
                to={tab.to}
                className={({ isActive }) =>
                  `inline-flex shrink-0 items-center gap-1.5 rounded-md px-2 py-1.5 text-xs font-semibold transition-colors duration-150 lg:px-3 ${
                    isActive
                      ? "bg-forest-800 text-white"
                      : "text-ink-600 hover:bg-surface hover:text-ink-900"
                  }`
                }
              >
                <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>{tab.label}</span>
              </NavLink>
            );
          })}
        </nav>
      </div>
    </div>
  );
}
