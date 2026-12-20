import { Trophy } from "lucide-react";
import { getTranslations } from "next-intl/server";
import Link from "next/link";
import { Suspense } from "react";

import {
  getChallengeHistory,
  getChallengeLobbyData,
} from "@/features/solo-match/server/get-challenge-page-data";
import { ChallengeHistoryList } from "@/features/solo-match/ui/challenge-history-list";
import { ChallengeLobbyView } from "@/features/solo-match/ui/challenge-lobby-view";
import {
  ChallengeHistorySkeleton,
  ChallengeLobbySkeleton,
} from "@/features/solo-match/ui/challenge-skeletons";
import { SoloUnfinishedWorkout } from "@/features/solo-match/ui/solo-unfinished-workout";
import { getActiveWorkoutSession } from "@/features/workout/server/get-active-workout-session";
import { I18nClientProvider } from "@/shared/i18n/client-provider";
import { PageTransition } from "@/shared/ui/page-transition";

export const metadata = { title: "Solo Challenge — 1v1 Live Arena | FITAI" };

async function ChallengeLobbyContent() {
  const [{ activeMatch, currentUserId }, openSession] = await Promise.all([
    getChallengeLobbyData(),
    getActiveWorkoutSession(),
  ]);
  return (
    <I18nClientProvider namespaces={["challenge", "workout"]}>
      <SoloUnfinishedWorkout activeMatch={activeMatch} openSession={openSession}>
        <ChallengeLobbyView
          activeMatch={activeMatch}
          currentUserId={currentUserId}
          key={`${currentUserId}:${activeMatch?.matchId ?? ""}:${activeMatch?.status ?? ""}`}
        />
      </SoloUnfinishedWorkout>
    </I18nClientProvider>
  );
}

async function ChallengeHistoryContent() {
  const [{ currentUserId, matches }, t] = await Promise.all([
    getChallengeHistory(),
    getTranslations("challenge.lobby"),
  ]);
  if (!matches) {
    return <p className="text-sm text-neutral-600">{t("errors.history")}</p>;
  }
  return (
    <I18nClientProvider namespaces={["challenge", "workout"]}>
      <ChallengeHistoryList currentUserId={currentUserId} matches={matches} />
    </I18nClientProvider>
  );
}

export default async function ChallengePage() {
  const t = await getTranslations("challenge.lobby");
  return (
    <PageTransition className="w-full bg-white">
      <header className="page-heading flex items-center justify-between gap-3 px-5 pt-6 pb-2 sm:px-6">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight text-[var(--color-text)]">
            {t("title")}
          </h1>
          <p className="mt-1 text-sm text-[var(--color-text-muted)]">{t("subtitle")}</p>
        </div>
        <Link
          href="/leaderboard"
          className="inline-flex items-center gap-1.5 rounded-xl border border-amber-500/20 bg-amber-500/10 px-3 py-1.5 text-xs font-bold text-amber-700 shadow-2xs transition-colors hover:bg-amber-500/20"
        >
          <Trophy aria-hidden="true" className="size-3.5 text-amber-500" />
          {t("leaderboard")}
        </Link>
      </header>
      <div className="px-5 pb-12 sm:px-6">
        <Suspense fallback={<ChallengeLobbySkeleton label={t("checkingActiveMatch")} />}>
          <ChallengeLobbyContent />
        </Suspense>
        <section aria-labelledby="challenge-history-heading" className="content-section pt-6">
          <h2
            className="mb-3 text-base font-bold text-[var(--color-text)]"
            id="challenge-history-heading"
          >
            {t("recentMatches")}
          </h2>
          <Suspense fallback={<ChallengeHistorySkeleton label={t("loadingRecentMatches")} />}>
            <ChallengeHistoryContent />
          </Suspense>
        </section>
      </div>
    </PageTransition>
  );
}
