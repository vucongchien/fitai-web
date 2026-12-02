import { createTranslator, type AbstractIntlMessages } from "next-intl";
import { Suspense } from "react";

import { getRoadmapPageData } from "@/features/roadmap/server/get-roadmap-page-data";
import { ActiveSessionConflictSlot } from "@/features/roadmap/ui/active-session-conflict-slot";
import { RoadmapView } from "@/features/roadmap/ui/roadmap-view";
import { getWorkoutStatsData } from "@/features/workout-stats/server/get-workout-stats-data";
import { WorkoutStatsPanel } from "@/features/workout-stats/ui/workout-stats-panel";
import { loadNamespaceMessages } from "@/shared/i18n/load-messages";
import { ScopedI18nProvider } from "@/shared/i18n/scoped-provider";
import { getLocalizedMetadata, getRequestLocale } from "@/shared/i18n/server";
import { PageTransition } from "@/shared/ui/page-transition";

export const generateMetadata = () => getLocalizedMetadata("roadmap");

async function WorkoutStatsContent({ children }: { children?: React.ReactNode }) {
  const data = await getWorkoutStatsData();
  return <WorkoutStatsPanel data={data}>{children}</WorkoutStatsPanel>;
}

async function RoadmapContent() {
  const data = await getRoadmapPageData();
  return <RoadmapView data={data} />;
}

async function RoadmapHeader() {
  const locale = await getRequestLocale();
  const messages = await loadNamespaceMessages(locale, ["workout"]);
  const t = createTranslator({
    locale,
    messages: messages as AbstractIntlMessages,
    namespace: "workout",
  });

  return (
    <header className="page-heading px-5 sm:px-6 pt-6 pb-2">
      <div>
        <h1>{t("roadmap.title")}</h1>
        <p>{t("roadmap.subtitle")}</p>
      </div>
    </header>
  );
}

function StatsSkeleton() {
  return (
    <div aria-busy="true" aria-label="Loading workout statistics" className="nutrition-skeleton">
      <div className="nutrition-skeleton__dial" />
      <div className="nutrition-skeleton__line" />
    </div>
  );
}

function RoadmapSkeleton() {
  return (
    <div className="roadmap-skeleton mt-4">
      <div className="skeleton-box h-12 w-full mb-4 rounded-[var(--radius-input)] bg-[var(--color-surface-subtle)]" />
      <div className="skeleton-box h-[300px] w-full rounded-[var(--radius-card)] bg-[var(--color-surface-subtle)]" />
    </div>
  );
}

const STATS_FALLBACK = <StatsSkeleton />;
const ROADMAP_FALLBACK = <RoadmapSkeleton />;
const HEADER_FALLBACK = (
  <header className="page-heading px-5 sm:px-6 pt-6 pb-2">
    <div className="h-12 w-48 rounded-[var(--radius-input)] bg-[var(--color-surface-subtle)]" />
  </header>
);

export default function RoadmapPage({
  searchParams,
}: {
  searchParams: Promise<{ conflict?: string; next?: string }>;
}) {
  return (
    <PageTransition className="w-full">
      <Suspense fallback={HEADER_FALLBACK}>
        <RoadmapHeader />
      </Suspense>

      <div className="px-5 sm:px-6 pb-8 bg-white">
        <Suspense fallback={STATS_FALLBACK}>
          <ScopedI18nProvider namespaces={["common", "workout", "challenge", "home"]}>
            <Suspense fallback={null}>
              <ActiveSessionConflictSlot searchParams={searchParams} />
            </Suspense>
            <Suspense fallback={STATS_FALLBACK}>
              <WorkoutStatsContent>
                <Suspense fallback={ROADMAP_FALLBACK}>
                  <RoadmapContent />
                </Suspense>
              </WorkoutStatsContent>
            </Suspense>
          </ScopedI18nProvider>
        </Suspense>
      </div>
    </PageTransition>
  );
}
