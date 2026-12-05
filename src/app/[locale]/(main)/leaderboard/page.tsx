import { getTranslations } from "next-intl/server";
import { cacheLife } from "next/cache";
import { Suspense } from "react";

import { getLeaderboardData } from "@/features/leaderboard/server/get-leaderboard";
import { LeaderboardSkeleton } from "@/features/leaderboard/ui/leaderboard-skeleton";
import { LeaderboardView } from "@/features/leaderboard/ui/leaderboard-view";
import { I18nClientProvider } from "@/shared/i18n/client-provider";
import { PageTransition } from "@/shared/ui/page-transition";

export async function generateMetadata() {
  const t = await getTranslations("common.meta");
  return { title: t("leaderboardPage"), description: t("leaderboardDescription") };
}

export const prefetch = "partial";

// Private per-session cache with a 5-minute stale, so the App Shell prefetch carries it.
// revalidatePath / router.refresh() still render it fresh on the server.
async function loadLeaderboardData() {
  "use cache: private";
  cacheLife("minutes");
  return getLeaderboardData(50);
}

async function LeaderboardContent() {
  const data = await loadLeaderboardData();
  return <LeaderboardView initialData={data} />;
}

export default function LeaderboardPage() {
  return (
    <I18nClientProvider namespaces={["profile"]}>
      <PageTransition className="w-full">
        <Suspense fallback={<LeaderboardSkeleton />}>
          <LeaderboardContent />
        </Suspense>
      </PageTransition>
    </I18nClientProvider>
  );
}
