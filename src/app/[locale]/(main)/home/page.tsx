import { getLocale, getTranslations } from "next-intl/server";
import { Suspense } from "react";

import { HomeStreakRepair } from "@/features/gamification/ui/home-streak-repair";
import { getCachedHomePageData } from "@/features/home/server/get-home-page-data";
import { HomeView } from "@/features/home/ui/home-view";
import { TodayHeader } from "@/features/home/ui/today-header";
import { I18nClientProvider } from "@/shared/i18n/client-provider";
import { PageTransition } from "@/shared/ui/page-transition";

export async function generateMetadata() {
  const meta = await getTranslations("common.meta");
  return { title: meta("home") };
}
export const prefetch = "partial";

async function HomeContent() {
  const data = await getCachedHomePageData(await getLocale());
  const gamification = data.gamification ?? {
    streakDays: data.streak.days,
    isActiveToday: false,
    coins: 0,
  };
  return (
    <>
      <HomeStreakRepair initialGamification={gamification} />
      <HomeView data={data} />
    </>
  );
}

function HomeSkeleton({ label }: { label: string }) {
  return (
    <div aria-busy="true" aria-label={label} className="home-skeleton px-5 sm:px-6 pb-8 space-y-4">
      <div className="skeleton-box mb-4 h-12 w-1/2 rounded-[10px] bg-[var(--color-surface-subtle)]" />
      <div className="skeleton-box h-60 w-full rounded-[14px] bg-[var(--color-surface-subtle)]" />
    </div>
  );
}

export default async function HomePage() {
  const t = await getTranslations("home");
  return (
    <I18nClientProvider namespaces={["home", "workout"]}>
      <PageTransition className="w-full">
        {/* Static Shell: LCP Title 'Today' and chassis header paint immediately (0ms) */}
        <TodayHeader />

        <Suspense fallback={<HomeSkeleton label={t("loading")} />}>
          <HomeContent />
        </Suspense>
      </PageTransition>
    </I18nClientProvider>
  );
}
