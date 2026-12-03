import { cacheLife } from "next/cache";
import { Suspense } from "react";

import { getProgressDashboardData } from "@/features/progress/server/get-progress-dashboard-data";
import { ProgressDashboardSkeleton } from "@/features/progress/ui/progress-dashboard-skeleton";
import { ProgressDashboardView } from "@/features/progress/ui/progress-dashboard-view";
import { PageTransition } from "@/shared/ui/page-transition";

export const metadata = { title: "Progress | FITAI" };
export const prefetch = "partial";

// Private per-session cache with a 5-minute stale, so the App Shell prefetch carries it.
// revalidatePath / router.refresh() still render it fresh on the server.
async function loadProgressDashboardData() {
  "use cache: private";
  cacheLife("minutes");
  return getProgressDashboardData();
}

async function ProgressSection() {
  const data = await loadProgressDashboardData();
  return <ProgressDashboardView data={data} />;
}

export default function ProgressPage() {
  return (
    <PageTransition className="w-full">
      <Suspense fallback={<ProgressDashboardSkeleton />}>
        <ProgressSection />
      </Suspense>
    </PageTransition>
  );
}
