import { getLocale, getTranslations } from "next-intl/server";
import { cacheLife } from "next/cache";
import { Suspense } from "react";

import { getSchedulePageData } from "@/features/roadmap/server/get-schedule-page-data";
import { ScheduleView } from "@/features/roadmap/ui/schedule-view";
import { I18nClientProvider } from "@/shared/i18n/client-provider";
import { LaneSkeleton } from "@/shared/ui/lane-skeleton";
import { PageTransition } from "@/shared/ui/page-transition";

export async function generateMetadata() {
  const meta = await getTranslations("common.meta");
  return { title: meta("schedulePage") };
}
export const prefetch = "partial";

// Private per-session cache with a 5-minute stale, so the App Shell prefetch carries it.
// revalidatePath / router.refresh() still render it fresh on the server.
async function loadSchedulePageData(locale: string) {
  "use cache: private";
  cacheLife("minutes");
  return getSchedulePageData(locale);
}

async function ScheduleContent() {
  const data = await loadSchedulePageData(await getLocale());
  return <ScheduleView data={data} />;
}

const SCHEDULE_FALLBACK = <LaneSkeleton />;

export default async function SchedulePage() {
  const t = await getTranslations("workout.schedule");
  return (
    <I18nClientProvider namespaces={["workout"]}>
      <PageTransition className="w-full">
        {/* Static shell: the heading paints before the schedule resolves. */}
        <header className="page-heading px-5 sm:px-6 pt-6 pb-2">
          <div>
            <h1>{t("title")}</h1>
            <p>{t("subtitle")}</p>
          </div>
        </header>

        <div className="px-5 sm:px-6 pb-8 bg-white">
          <Suspense fallback={SCHEDULE_FALLBACK}>
            <ScheduleContent />
          </Suspense>
        </div>
      </PageTransition>
    </I18nClientProvider>
  );
}
