import { getSoloMatchResultData } from "@/features/solo-match/server/get-challenge-page-data";
import { ChallengeResultView } from "@/features/solo-match/ui/challenge-result-view";
import { I18nClientProvider } from "@/shared/i18n/client-provider";
import { PageTransition } from "@/shared/ui/page-transition";

export const metadata = { title: "Match Result — Solo Challenge | FITAI" };

export default async function ChallengeResultPage({
  params,
}: {
  params: Promise<{ matchId: string }>;
}) {
  const { matchId } = await params;
  const { currentUserId, match } = await getSoloMatchResultData(matchId);
  return (
    <I18nClientProvider namespaces={["social", "challenge"]}>
      <PageTransition className="w-full">
        <ChallengeResultView currentUserId={currentUserId} match={match} />
      </PageTransition>
    </I18nClientProvider>
  );
}
