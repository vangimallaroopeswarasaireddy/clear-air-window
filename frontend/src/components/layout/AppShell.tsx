import { useEffect, type ReactNode } from "react";
import { useLocation } from "react-router-dom";
import { Footer } from "./Footer";
import { Navbar } from "./Navbar";
import { WorkspaceNav } from "./WorkspaceNav";

const ROUTE_TITLES: Record<string, string> = {
  "/": "Clear Air Window — Environmental Intelligence Platform",
  "/features": "Features — Clear Air Window",
  "/about": "About Us — Clear Air Window",
  "/contact": "Contact & Support — Clear Air Window",
  "/developers": "Developer Profiles — Clear Air Window",
  "/terms": "Terms & Conditions — Clear Air Window",
  "/privacy": "Privacy Policy — Clear Air Window",
  "/credits": "Photo & Asset Credits — Clear Air Window",
  "/dashboard": "Dashboard — Clear Air Window",
  "/compare": "Ground Comparison — Clear Air Window",
  "/map": "Interactive Map — Clear Air Window",
  "/analytics": "Environmental Analytics — Clear Air Window",
  "/recommendations": "Recommendations & Audit Trail — Clear Air Window",
  "/methodology": "Data Sources & Methodology — Clear Air Window",
  "/admin": "Admin & Operations — Clear Air Window",
};

interface AppShellProps {
  children: ReactNode;
}

export function AppShell({ children }: AppShellProps) {
  const { pathname, hash } = useLocation();

  useEffect(() => {
    const normalized =
      pathname.length > 1 ? pathname.replace(/\/+$/, "") : pathname;
    document.title =
      ROUTE_TITLES[normalized] ?? "Page Not Found — Clear Air Window";
  }, [pathname]);

  useEffect(() => {
    if (!hash) {
      window.scrollTo({ top: 0, behavior: "auto" });
    }
  }, [pathname, hash]);

  return (
    <div className="flex min-h-screen flex-col bg-canvas text-ink-900">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:rounded-lg focus:bg-forest-900 focus:px-4 focus:py-2 focus:text-xs focus:font-semibold focus:text-white"
      >
        Skip to main content
      </a>
      <Navbar />
      <WorkspaceNav />
      <main
        id="main-content"
        tabIndex={-1}
        className="mx-auto w-full max-w-7xl flex-1 px-4 py-6 focus:outline-none sm:px-6 sm:py-8 lg:px-8"
      >
        {children}
      </main>
      <Footer />
    </div>
  );
}
