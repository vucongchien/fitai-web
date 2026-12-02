import { Suspense } from "react";

import { getLeaderboardData } from "@/features/leaderboard/server/get-leaderboard";
import { LeaderboardSkeleton } from "@/features/leaderboard/ui/leaderboard-skeleton";
import { LeaderboardView } from "@/features/leaderboard/ui/leaderboard-view";
import { ScopedI18nProvider } from "@/shared/i18n/scoped-provider";
import { getLocalizedMetadata } from "@/shared/i18n/server";
import { PageTransition } from "@/shared/ui/page-transition";

export const generateMetadata = () => getLocalizedMetadata("leaderboard");

async function LeaderboardContent() {
  const data = await getLeaderboardData(50);
  return <LeaderboardView initialData={data} />;
}

export default function LeaderboardPage() {
  return (
    <PageTransition className="w-full">
      <Suspense fallback={<LeaderboardSkeleton />}>
        <ScopedI18nProvider namespaces={["common", "profile"]}>
          <LeaderboardContent />
        </ScopedI18nProvider>
      </Suspense>
    </PageTransition>
  );
}
