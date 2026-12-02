import { headers } from "next/headers";
import { Suspense } from "react";

import { getSoloInviteView } from "@/features/solo-match/server/get-solo-invite";
import { InviteReceiverView } from "@/features/solo-match/ui/invite-receiver-view";
import { getAuthenticatedSession } from "@/shared/auth/session";
import { parseInviteCode } from "@/shared/auth/solo-invite-redirect";

export const metadata = {
  title: "Solo Challenge invitation | FITAI",
  robots: { index: false, follow: false },
};

type InvitePageProps = { params: Promise<{ code: string }> };

async function InviteContent({ params }: InvitePageProps) {
  const { code: rawCode } = await params;
  const code = parseInviteCode(rawCode);
  const [session, head, response] = await Promise.all([
    getAuthenticatedSession(),
    headers(),
    getSoloInviteView(code),
  ]);
  if (response.status === "unavailable" || response.status === "auth") {
    return (
      <main className="mx-auto max-w-xl space-y-3 px-5 py-10">
        <h1 className="text-3xl font-bold">Invitation unavailable</h1>
        <p>
          {response.status === "auth"
            ? "Sign in and reopen the invitation."
            : "We couldn’t load this link. Refresh the page to try again."}
        </p>
      </main>
    );
  }
  return (
    <InviteReceiverView
      code={code ?? ""}
      userId={session.accessToken || session.refreshToken ? session.userId : undefined}
      embedded={/zalo|fban|fbav|messenger|instagram/i.test(head.get("user-agent") ?? "")}
      invite={response.status === "open" ? response.invite : null}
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
