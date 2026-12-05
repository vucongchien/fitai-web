import { getLocale, getTranslations } from "next-intl/server";
import { cacheLife } from "next/cache";
import { Suspense } from "react";

import { getProgressDashboardData } from "@/features/progress/server/get-progress-dashboard-data";
import { ProgressDashboardSkeleton } from "@/features/progress/ui/progress-dashboard-skeleton";
import { ProgressDashboardView } from "@/features/progress/ui/progress-dashboard-view";
import { I18nClientProvider } from "@/shared/i18n/client-provider";
import { PageTransition } from "@/shared/ui/page-transition";

export async function generateMetadata() {
  const t = await getTranslations("common.meta");
  return { title: t("progressPage") };
}
export const prefetch = "partial";

// Private per-session cache with a 5-minute stale, so the App Shell prefetch carries it.
// revalidatePath / router.refresh() still render it fresh on the server.
async function loadProgressDashboardData(locale: string) {
  "use cache: private";
  cacheLife("minutes");
  return getProgressDashboardData(locale);
}

async function ProgressSection() {
  const data = await loadProgressDashboardData(await getLocale());
  return <ProgressDashboardView data={data} />;
}

export default function ProgressPage() {
  return (
    <I18nClientProvider namespaces={["profile", "workout"]}>
      <PageTransition className="w-full">
        <Suspense fallback={<ProgressDashboardSkeleton />}>
          <ProgressSection />
        </Suspense>
      </PageTransition>
    </I18nClientProvider>
  );
}
