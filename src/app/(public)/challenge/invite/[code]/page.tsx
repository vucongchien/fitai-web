import { headers } from "next/headers";
import { Suspense } from "react";

import { timestampToIso } from "@/features/solo-match/domain/match-state";
import { getSoloInvite } from "@/features/solo-match/server/get-solo-invite";
import { InviteReceiverView } from "@/features/solo-match/ui/invite-receiver-view";
import { InviteStatus } from "@/shared/api/gen/contracts/core/solo_match/v1/message/invite_message_pb";
import { getAuthenticatedSession } from "@/shared/auth/session";
import { safeInternalRedirect } from "@/shared/auth/solo-invite-redirect";

export const metadata = {
  title: "Solo Challenge invitation | FITAI",
  robots: { index: false, follow: false },
};

type InvitePageProps = { params: Promise<{ code: string }> };

async function InviteContent({ params }: InvitePageProps) {
  const { code: rawCode } = await params;
  const code = safeInternalRedirect(`/challenge/invite/${rawCode}`)?.split("/").at(-1) ?? "";
  const [session, head, response] = await Promise.all([
    getAuthenticatedSession(),
    headers(),
    code ? getSoloInvite(code).catch(() => undefined) : null,
  ]);
  if (response === undefined) {
    return (
      <main className="mx-auto max-w-xl space-y-3 px-5 py-10">
        <h1 className="text-3xl font-bold">Invitation unavailable</h1>
        <p>We couldn’t load this link. Refresh the page to try again.</p>
      </main>
    );
  }
  const expiry = timestampToIso(response?.expiresAt);
  const serverTime = timestampToIso(response?.serverTime);
  const invite =
    response?.status === InviteStatus.OPEN && expiry && serverTime
      ? {
          name: response.inviterDisplayName || "Challenger",
          avatarUrl: /^https?:\/\//i.test(response.inviterAvatarUrl)
            ? response.inviterAvatarUrl
            : "",
          remainingSeconds: Math.max(
            0,
            Math.ceil((Date.parse(expiry) - Date.parse(serverTime)) / 1000),
          ),
        }
      : null;

  return (
    <InviteReceiverView
      code={code}
      userId={session.accessToken || session.refreshToken ? session.userId : undefined}
      embedded={/zalo|fban|fbav|messenger|instagram/i.test(head.get("user-agent") ?? "")}
      invite={invite}
    />
  );
}

export default function InvitePage({ params }: InvitePageProps) {
  return (
    <Suspense
      fallback={
        <p role="status" className="p-5">
          Loading invitation…
        </p>
      }
    >
      <InviteContent params={params} />
    </Suspense>
  );
}
