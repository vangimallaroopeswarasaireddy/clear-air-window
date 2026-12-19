import { Component, lazy, Suspense, type ReactNode } from "react";
import { BrowserRouter, Route, Routes } from "react-router-dom";
import { AppShell } from "./components/layout/AppShell";
import { ButtonLink } from "./components/common/Button";
import { EmptyStateCard, LoadingCard } from "./components/common/StateCard";
import { LandingPage } from "./pages/LandingPage";
import { DashboardPage } from "./pages/DashboardPage";
import { ComparisonPage } from "./pages/ComparisonPage";

// Lazy-load heavy visualization (Leaflet map, Recharts analytics) and secondary
// routes so `/` and `/dashboard` never download ~570 kB of unused vendor JS.
const MapPage = lazy(() =>
  import("./pages/MapPage").then((m) => ({ default: m.MapPage })),
);
const AnalyticsPage = lazy(() =>
  import("./pages/AnalyticsPage").then((m) => ({ default: m.AnalyticsPage })),
);
const RecommendationPage = lazy(() =>
  import("./pages/RecommendationPage").then((m) => ({
    default: m.RecommendationPage,
  })),
);
const MethodologyPage = lazy(() =>
  import("./pages/MethodologyPage").then((m) => ({
    default: m.MethodologyPage,
  })),
);
const AdminPage = lazy(() =>
  import("./pages/AdminPage").then((m) => ({ default: m.AdminPage })),
);
const FeaturesPage = lazy(() =>
  import("./pages/FeaturesPage").then((m) => ({ default: m.FeaturesPage })),
);
const AboutPage = lazy(() =>
  import("./pages/AboutPage").then((m) => ({ default: m.AboutPage })),
);
const ContactPage = lazy(() =>
  import("./pages/ContactPage").then((m) => ({ default: m.ContactPage })),
);
const DeveloperProfilesPage = lazy(() =>
  import("./pages/DeveloperProfilesPage").then((m) => ({
    default: m.DeveloperProfilesPage,
  })),
);
const TermsPage = lazy(() =>
  import("./pages/TermsPage").then((m) => ({ default: m.TermsPage })),
);
const PrivacyPage = lazy(() =>
  import("./pages/PrivacyPage").then((m) => ({ default: m.PrivacyPage })),
);
const PhotoCreditsPage = lazy(() =>
  import("./pages/PhotoCreditsPage").then((m) => ({
    default: m.PhotoCreditsPage,
  })),
);

function NotFoundPage() {
  return (
    <EmptyStateCard
      title="Page not found"
      description="The route you opened does not exist in Clear Air Window."
      action={
        <ButtonLink to="/" variant="primary" size="sm">
          Return Home
        </ButtonLink>
      }
    />
  );
}

interface ErrorBoundaryState {
  hasError: boolean;
}

class AppErrorBoundary extends Component<
  { children: ReactNode },
  ErrorBoundaryState
> {
  state: ErrorBoundaryState = { hasError: false };

  static getDerivedStateFromError(): ErrorBoundaryState {
    return { hasError: true };
  }

  render() {
    if (this.state.hasError) {
      return (
        <EmptyStateCard
          title="Something went wrong while rendering this page"
          description="An unexpected UI error occurred. Reload or return to the home page to continue."
          action={
            <ButtonLink
              to="/"
              variant="primary"
              size="sm"
              onClick={() => this.setState({ hasError: false })}
            >
              Return Home
            </ButtonLink>
          }
        />
      );
    }
    return this.props.children;
  }
}

export function App() {
  return (
    <BrowserRouter>
      <AppShell>
        <AppErrorBoundary>
          <Suspense fallback={<LoadingCard message="Loading page..." />}>
            <Routes>
              <Route path="/" element={<LandingPage />} />
              <Route path="/features" element={<FeaturesPage />} />
              <Route path="/about" element={<AboutPage />} />
              <Route path="/contact" element={<ContactPage />} />
              <Route path="/developers" element={<DeveloperProfilesPage />} />
              <Route path="/terms" element={<TermsPage />} />
              <Route path="/privacy" element={<PrivacyPage />} />
              <Route path="/credits" element={<PhotoCreditsPage />} />
              <Route path="/dashboard" element={<DashboardPage />} />
              <Route path="/compare" element={<ComparisonPage />} />
              <Route path="/map" element={<MapPage />} />
              <Route path="/analytics" element={<AnalyticsPage />} />
              <Route path="/recommendations" element={<RecommendationPage />} />
              <Route path="/methodology" element={<MethodologyPage />} />
              <Route path="/admin" element={<AdminPage />} />
              <Route path="*" element={<NotFoundPage />} />
            </Routes>
          </Suspense>
        </AppErrorBoundary>
      </AppShell>
    </BrowserRouter>
  );
}

export default App;
