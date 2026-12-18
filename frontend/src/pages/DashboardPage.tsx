import { useMemo, useState } from "react";
import { GitCompare, Info, PlusCircle } from "lucide-react";
import { useGrounds } from "../hooks/useGrounds";
import { useGroundWindowsMap } from "../hooks/useGroundWindowsMap";
import { Button, ButtonLink } from "../components/common/Button";
import { PageHeader } from "../components/common/PageHeader";
import {
  EmptyStateCard,
  ErrorStateCard,
  LoadingCard,
} from "../components/common/StateCard";
import { OverviewStats } from "../components/dashboard/OverviewStats";
import {
  GroundFilters,
  type ConfidenceFilterValue,
} from "../components/dashboard/GroundFilters";
import { GroundCard } from "../components/dashboard/GroundCard";

export function DashboardPage() {
  const [selectedCity, setSelectedCity] = useState<string>("");
  const [selectedConfidence, setSelectedConfidence] =
    useState<ConfidenceFilterValue>("ALL");
  const [windowsRefreshKey, setWindowsRefreshKey] = useState<number>(0);

  const groundsQuery = useGrounds();
  const allGrounds = useMemo(
    () => groundsQuery.data?.grounds ?? [],
    [groundsQuery.data],
  );

  const cities = useMemo(() => {
    const unique = new Set<string>();
    for (const ground of allGrounds) {
      if (ground.city.trim()) {
        unique.add(ground.city);
      }
    }
    return Array.from(unique).sort((a, b) => a.localeCompare(b));
  }, [allGrounds]);

  const filteredGrounds = useMemo(() => {
    return allGrounds.filter((ground) => {
      if (selectedCity && ground.city !== selectedCity) {
        return false;
      }
      if (selectedConfidence !== "ALL") {
        const band = ground.latestSnapshot?.confidenceBand ?? "INSUFFICIENT";
        if (band !== selectedConfidence) {
          return false;
        }
      }
      return true;
    });
  }, [allGrounds, selectedCity, selectedConfidence]);

  const visibleGroundIds = useMemo(
    () => filteredGrounds.slice(0, 12).map((g) => g.groundId),
    [filteredGrounds],
  );

  const windowsMap = useGroundWindowsMap(visibleGroundIds, windowsRefreshKey);

  const isFiltered = selectedCity !== "" || selectedConfidence !== "ALL";

  const handleClearFilters = () => {
    setSelectedCity("");
    setSelectedConfidence("ALL");
  };

  const handleRefresh = () => {
    groundsQuery.refetch();
    setWindowsRefreshKey((prev) => prev + 1);
  };

  const compareAllHref =
    filteredGrounds.length >= 2
      ? `/compare?groundIds=${filteredGrounds
          .slice(0, 4)
          .map((g) => encodeURIComponent(g.groundId))
          .join(",")}`
      : "/compare";

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Live Campus Air Quality"
        title="Dashboard"
        description="Monitor raw PM2.5 concentrations (µg/m³) alongside decoupled data confidence scores, nearest station distances, observation ages, and ranked CAMS 2-hour practice windows."
        actions={
          <ButtonLink to={compareAllHref} variant="primary" size="sm">
            <GitCompare className="h-4 w-4" aria-hidden="true" />
            <span>Compare Grounds</span>
          </ButtonLink>
        }
      />

      {/* Decoupled Axes & Scale Honesty Notice */}
      <div className="flex items-start gap-2.5 rounded-xl border border-sky-border bg-sky-tint/65 px-4 py-3 text-xs text-ink-900">
        <Info
          className="mt-0.5 h-4 w-4 shrink-0 text-sky-accent"
          aria-hidden="true"
        />
        <p className="leading-relaxed">
          <strong>Two separate axes:</strong> Data Confidence (0–100) measures
          evidence quality (station proximity, freshness, pollutant
          completeness, reliability) and never depends on pollution severity.
          Short-interval CPCB labels are indicative estimates only (never mixed
          with US EPA AQI), and forecasts use Open-Meteo CAMS (~45 km grid).
        </p>
      </div>

      {/* Loading State */}
      {groundsQuery.loading && !groundsQuery.data && (
        <LoadingCard message="Fetching active campus grounds from /v1/grounds..." />
      )}

      {/* Error / Offline State */}
      {groundsQuery.error && (
        <ErrorStateCard
          title="Unable to reach the Clear Air Window API"
          error={groundsQuery.error}
          onRetry={handleRefresh}
        />
      )}

      {/* Loaded State */}
      {groundsQuery.data && (
        <>
          <OverviewStats
            grounds={filteredGrounds}
            totalRegisteredCount={allGrounds.length}
            isFiltered={isFiltered}
            generatedAtUtc={groundsQuery.data.generatedAtUtc}
          />

          <GroundFilters
            cities={cities}
            selectedCity={selectedCity}
            onCityChange={setSelectedCity}
            selectedConfidence={selectedConfidence}
            onConfidenceChange={setSelectedConfidence}
            onClearFilters={handleClearFilters}
            onRefresh={handleRefresh}
            refreshing={groundsQuery.loading}
          />

          {allGrounds.length === 0 ? (
            <EmptyStateCard
              title="No active campus grounds registered yet"
              description="The backend API responded cleanly, but no active grounds have been seeded or created yet. Register a ground via the Admin & Operations page or run the backend ground seeder — Clear Air Window never displays fabricated placeholder readings."
              action={
                <div className="flex flex-wrap items-center justify-center gap-2">
                  <ButtonLink to="/admin" variant="primary" size="sm">
                    <PlusCircle className="h-4 w-4" aria-hidden="true" />
                    <span>Open Admin &amp; Operations</span>
                  </ButtonLink>
                  <ButtonLink to="/methodology" variant="secondary" size="sm">
                    Read Methodology
                  </ButtonLink>
                </div>
              }
            />
          ) : filteredGrounds.length === 0 ? (
            <EmptyStateCard
              title="No grounds match your current filters"
              description="Try clearing the city or confidence band filter to view all monitored campus grounds."
              action={
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={handleClearFilters}
                >
                  Clear All Filters
                </Button>
              }
            />
          ) : (
            <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
              {filteredGrounds.map((ground, index) => {
                const filteredPartner =
                  filteredGrounds.length > 1
                    ? filteredGrounds[(index + 1) % filteredGrounds.length]
                    : undefined;
                const fallbackPartner = allGrounds.find(
                  (candidate) => candidate.groundId !== ground.groundId,
                );
                const partner = filteredPartner ?? fallbackPartner;
                const comparePartnerId =
                  partner && partner.groundId !== ground.groundId
                    ? partner.groundId
                    : undefined;
                return (
                  <GroundCard
                    key={ground.groundId}
                    ground={ground}
                    windowsEntry={windowsMap[ground.groundId]}
                    comparePartnerId={comparePartnerId}
                  />
                );
              })}
            </div>
          )}
        </>
      )}
    </div>
  );
}
