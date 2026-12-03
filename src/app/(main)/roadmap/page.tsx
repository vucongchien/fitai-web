import { cacheLife } from "next/cache";
import { Suspense } from "react";

import { getRoadmapPageData } from "@/features/roadmap/server/get-roadmap-page-data";
import { ActiveSessionConflictSlot } from "@/features/roadmap/ui/active-session-conflict-slot";
import { RoadmapView } from "@/features/roadmap/ui/roadmap-view";
import { getWorkoutStatsData } from "@/features/workout-stats/server/get-workout-stats-data";
import { WorkoutStatsPanel } from "@/features/workout-stats/ui/workout-stats-panel";
import { PageTransition } from "@/shared/ui/page-transition";

export const metadata = { title: "Workout" };
export const prefetch = "partial";

// Private per-session cache with a 5-minute stale, so the App Shell prefetch carries it.
// revalidatePath / router.refresh() still render it fresh on the server.
async function loadWorkoutStatsData() {
  "use cache: private";
  cacheLife("minutes");
  return getWorkoutStatsData();
}

async function loadRoadmapPageData() {
  "use cache: private";
  cacheLife("minutes");
  return getRoadmapPageData();
}

async function WorkoutStatsContent({ children }: { children?: React.ReactNode }) {
  const data = await loadWorkoutStatsData();
  return <WorkoutStatsPanel data={data}>{children}</WorkoutStatsPanel>;
}

async function RoadmapContent() {
  const data = await loadRoadmapPageData();
  return <RoadmapView data={data} />;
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

export default function RoadmapPage({
  searchParams,
}: {
  searchParams: Promise<{ conflict?: string; next?: string }>;
}) {
  return (
    <PageTransition className="w-full">
      <header className="page-heading px-5 sm:px-6 pt-6 pb-2">
        <div>
          <h1>Workout</h1>
          <p>What you have completed, and what the four-week route holds next.</p>
        </div>
      </header>

      <div className="px-5 sm:px-6 pb-8 bg-white">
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
      </div>
    </PageTransition>
  );
}
