import { createClient } from "@connectrpc/connect";
import { getTranslations } from "next-intl/server";
import { cacheLife } from "next/cache";
import { Suspense } from "react";

import { getChallengeLobbyData } from "@/features/solo-match/server/get-challenge-page-data";
import { InviteLobbyView } from "@/features/solo-match/ui/invite-lobby-view";
import { SoloUnfinishedWorkout } from "@/features/solo-match/ui/solo-unfinished-workout";
import { getActiveWorkoutSession } from "@/features/workout/server/get-active-workout-session";
import { SocialService } from "@/shared/api/gen/contracts/supporting/social/v1/service/social_service_pb";
import { createServerTransport } from "@/shared/api/server/transport";
import { getAuthenticatedSession } from "@/shared/auth/session";
import { I18nClientProvider } from "@/shared/i18n/client-provider";

export const metadata = { title: "Play with a Friend | FITAI" };

export const prefetch = "partial";

// Private per-session cache with a 5-minute stale; follow/unfollow revalidates this path.
async function loadInviteLobby() {
  "use cache: private";
  cacheLife("minutes");
  const { accessToken, userId } = await getAuthenticatedSession();
  if (!accessToken || !userId) return null;
  const social = createClient(SocialService, createServerTransport(accessToken));
  const following = await social
    .getFollowing({ pageSize: 100 }, { timeoutMs: 4_000 })
    .catch(() => null);
  return {
    userId,
    following: following?.following.map(({ userId, fullName }) => ({ userId, fullName })) ?? [],
  };
}

async function InviteLobbyContent() {
  const t = await getTranslations("challenge.inviteLobby");
  const lobby = await loadInviteLobby();
  if (!lobby)
    return (
      <p role="status" className="p-5">
        {t("signInToCreate")}
      </p>
    );
  return (
    <I18nClientProvider namespaces={["challenge", "workout"]}>
      <InviteLobbyView userId={lobby.userId} following={lobby.following} />
    </I18nClientProvider>
  );
}

// Streams on its own so the cached lobby still appears instantly.
async function InviteUnfinishedWorkout() {
  const [{ activeMatch }, openSession] = await Promise.all([
    getChallengeLobbyData(),
    getActiveWorkoutSession(),
  ]);
  return (
    <I18nClientProvider namespaces={["challenge", "workout"]}>
      <div className="mx-auto max-w-2xl px-5 pt-5 empty:hidden sm:px-8">
        <SoloUnfinishedWorkout activeMatch={activeMatch} openSession={openSession} />
      </div>
    </I18nClientProvider>
  );
}

export default async function InviteLobbyPage() {
  const t = await getTranslations("challenge.inviteLobby");
  return (
    <>
      <Suspense fallback={null}>
        <InviteUnfinishedWorkout />
      </Suspense>
      <Suspense
        fallback={
          <p role="status" className="p-5">
            {t("loadingLobby")}
          </p>
        }
      >
        <InviteLobbyContent />
      </Suspense>
    </>
  );
}
