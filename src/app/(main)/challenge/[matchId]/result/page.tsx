import { cacheLife } from "next/cache";
import { Suspense } from "react";

import { getSoloMatchResultData } from "@/features/solo-match/server/get-challenge-page-data";
import { ChallengeResultView } from "@/features/solo-match/ui/challenge-result-view";
import { PageTransition } from "@/shared/ui/page-transition";

export const metadata = { title: "Match Result — Solo Challenge | FITAI" };
export const prefetch = "partial";

// Private per-session cache with a 5-minute stale, so the App Shell prefetch carries it.
async function loadMatchResult(matchId: string) {
  "use cache: private";
  cacheLife("minutes");
  return getSoloMatchResultData(matchId);
}

async function ChallengeResultContent({ params }: { params: Promise<{ matchId: string }> }) {
  const { matchId } = await params;
  const data = await loadMatchResult(matchId);
  return <ChallengeResultView currentUserId={data.currentUserId} match={data.match} />;
}

function ChallengeResultSkeleton() {
  return (
    <div aria-busy="true" aria-label="Loading match result" className="px-4 pt-4 pb-8 sm:px-8">
      <div aria-hidden="true">
        <div className="h-60 rounded-xl bg-surface-subtle" />
        <div className="mt-6 h-32 rounded-xl border border-border" />
      </div>
    </div>
  );
}

const RESULT_FALLBACK = <ChallengeResultSkeleton />;

export default function ChallengeResultPage({ params }: { params: Promise<{ matchId: string }> }) {
  return (
    <PageTransition className="w-full">
      <Suspense fallback={RESULT_FALLBACK}>
        <ChallengeResultContent params={params} />
      </Suspense>
    </PageTransition>
  );
}
