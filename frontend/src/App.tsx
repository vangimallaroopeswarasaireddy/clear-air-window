import { BrowserRouter, Link, Route, Routes } from "react-router-dom";
import { AppShell } from "./components/layout/AppShell";
import { EmptyStateCard } from "./components/common/StateCard";
import { LandingPage } from "./pages/LandingPage";
import { DashboardPage } from "./pages/DashboardPage";
import { ComparisonPage } from "./pages/ComparisonPage";
import { MapPage } from "./pages/MapPage";
import { AnalyticsPage } from "./pages/AnalyticsPage";
import { RecommendationPage } from "./pages/RecommendationPage";
import { MethodologyPage } from "./pages/MethodologyPage";
import { AdminPage } from "./pages/AdminPage";

function NotFoundPage() {
  return (
    <EmptyStateCard
      title="Page not found"
      description="The route you opened does not exist in Clear Air Window."
      action={
        <Link
          to="/"
          className="inline-flex items-center rounded-lg bg-teal-700 px-4 py-2 text-xs font-semibold text-white hover:bg-teal-800"
        >
          Return Home
        </Link>
      }
    />
  );
}

export function App() {
  return (
    <BrowserRouter>
      <AppShell>
        <Routes>
          <Route path="/" element={<LandingPage />} />
          <Route path="/dashboard" element={<DashboardPage />} />
          <Route path="/compare" element={<ComparisonPage />} />
          <Route path="/map" element={<MapPage />} />
          <Route path="/analytics" element={<AnalyticsPage />} />
          <Route path="/recommendations" element={<RecommendationPage />} />
          <Route path="/methodology" element={<MethodologyPage />} />
          <Route path="/admin" element={<AdminPage />} />
          <Route path="*" element={<NotFoundPage />} />
        </Routes>
      </AppShell>
    </BrowserRouter>
  );
}

export default App;
