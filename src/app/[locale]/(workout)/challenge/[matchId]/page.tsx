import { ActiveSessionConflictBanner } from "@/features/roadmap/ui/active-session-conflict-banner";
import { getSoloMatchSessionData } from "@/features/solo-match/server/get-challenge-page-data";
import { DuelArenaView } from "@/features/solo-match/ui/duel-arena-view";
import { I18nClientProvider } from "@/shared/i18n/client-provider";
import { PageTransition } from "@/shared/ui/page-transition";

export const metadata = { title: "1v1 Live Arena — Solo Challenge | FITAI" };

export default async function DuelArenaPage({ params }: { params: Promise<{ matchId: string }> }) {
  const { matchId } = await params;
  const { unfinishedWorkout, ...data } = await getSoloMatchSessionData(matchId);
  return (
    <I18nClientProvider namespaces={["challenge", "social", "workout"]}>
      {unfinishedWorkout ? (
        <PageTransition className="mx-auto w-full max-w-[640px] px-5 pt-6">
          <ActiveSessionConflictBanner {...unfinishedWorkout} key={unfinishedWorkout.sessionId} />
        </PageTransition>
      ) : (
        <PageTransition className="w-full">
          <DuelArenaView {...data} key={matchId} />
        </PageTransition>
      )}
    </I18nClientProvider>
  );
}
