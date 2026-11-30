import { createClient } from "@connectrpc/connect";
import { Suspense } from "react";

import { InviteLobbyView } from "@/features/solo-match/ui/invite-lobby-view";
import { SocialService } from "@/shared/api/gen/contracts/supporting/social/v1/service/social_service_pb";
import { createServerTransport } from "@/shared/api/server/transport";
import { getAuthenticatedSession } from "@/shared/auth/session";

export const metadata = { title: "Invite a friend | FITAI" };

async function InviteLobbyContent() {
  const { accessToken, userId } = await getAuthenticatedSession();
  if (!accessToken || !userId)
    return (
      <p role="status" className="p-5">
        Sign in to create an invitation.
      </p>
    );
  const social = createClient(SocialService, createServerTransport(accessToken));
  const following = await social
    .getFollowing({ pageSize: 100 }, { timeoutMs: 4_000 })
    .catch(() => null);
  return (
    <InviteLobbyView
      userId={userId}
      following={following?.following.map(({ userId, fullName }) => ({ userId, fullName })) ?? []}
    />
  );
}

export default function InviteLobbyPage() {
  return (
    <Suspense
      fallback={
        <p role="status" className="p-5">
          Loading invitation lobby…
        </p>
      }
    >
      <InviteLobbyContent />
    </Suspense>
  );
}
