import { Suspense } from "react";

import { getProgressDashboardData } from "@/features/progress/server/get-progress-dashboard-data";
import { ProgressDashboardSkeleton } from "@/features/progress/ui/progress-dashboard-skeleton";
import { ProgressDashboardView } from "@/features/progress/ui/progress-dashboard-view";
import { ScopedI18nProvider } from "@/shared/i18n/scoped-provider";
import { getLocalizedMetadata } from "@/shared/i18n/server";
import { PageTransition } from "@/shared/ui/page-transition";

export const generateMetadata = () => getLocalizedMetadata("progress");

async function ProgressSection() {
  const data = await getProgressDashboardData();
  return <ProgressDashboardView data={data} />;
}

export default function ProgressPage() {
  return (
    <PageTransition className="w-full">
      <Suspense fallback={<ProgressDashboardSkeleton />}>
        <ScopedI18nProvider namespaces={["common", "profile"]}>
          <ProgressSection />
        </ScopedI18nProvider>
      </Suspense>
    </PageTransition>
  );
}
