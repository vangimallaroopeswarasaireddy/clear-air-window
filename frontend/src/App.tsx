import { BrowserRouter, Route, Routes } from "react-router-dom";
import { AppShell } from "./components/layout/AppShell";
import { ButtonLink } from "./components/common/Button";
import { EmptyStateCard } from "./components/common/StateCard";
import { LandingPage } from "./pages/LandingPage";
import { FeaturesPage } from "./pages/FeaturesPage";
import { AboutPage } from "./pages/AboutPage";
import { ContactPage } from "./pages/ContactPage";
import { DeveloperProfilesPage } from "./pages/DeveloperProfilesPage";
import { TermsPage } from "./pages/TermsPage";
import { PrivacyPage } from "./pages/PrivacyPage";
import { PhotoCreditsPage } from "./pages/PhotoCreditsPage";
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
        <ButtonLink to="/" variant="primary" size="sm">
          Return Home
        </ButtonLink>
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
      </AppShell>
    </BrowserRouter>
  );
}

export default App;
