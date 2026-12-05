import { getLocale, getTranslations } from "next-intl/server";
import { Suspense } from "react";

import { HeaderGamificationChips } from "@/features/gamification/ui/header-gamification-chips";
import { getCachedHomePageData } from "@/features/home/server/get-home-page-data";
import { HomeView } from "@/features/home/ui/home-view";
import { TodayHeader } from "@/features/home/ui/today-header";
import { I18nClientProvider } from "@/shared/i18n/client-provider";
import { isAppLocale } from "@/shared/i18n/config";
import { PageTransition } from "@/shared/ui/page-transition";

export async function generateMetadata() {
  const meta = await getTranslations("common.meta");
  return { title: meta("home") };
}
export const prefetch = "partial";

async function HomeContent() {
  const locale = await getLocale();
  const data = await getCachedHomePageData(locale);
  return (
    <>
      <HeaderGamificationChips
        locale={isAppLocale(locale) ? locale : "en"}
        streakDays={data.gamification?.streakDays ?? data.streak.days}
        isActiveToday={data.gamification?.isActiveToday ?? false}
        coins={data.gamification?.coins ?? 0}
      />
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
    <I18nClientProvider namespaces={["home"]}>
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
