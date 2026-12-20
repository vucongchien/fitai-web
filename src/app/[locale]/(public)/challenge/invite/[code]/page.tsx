import "@/app/globals.css";
import { getTranslations } from "next-intl/server";
import { headers } from "next/headers";
import { Suspense } from "react";

import { getSoloInviteView } from "@/features/solo-match/server/get-solo-invite";
import { InviteReceiverView } from "@/features/solo-match/ui/invite-receiver-view";
import { getAuthenticatedSession } from "@/shared/auth/session";
import { parseInviteCode } from "@/shared/auth/solo-invite-redirect";
import { I18nClientProvider } from "@/shared/i18n/client-provider";

export const metadata = {
  title: "Solo Challenge invitation | FITAI",
  robots: { index: false, follow: false },
};

type InvitePageProps = { params: Promise<{ code: string }> };

async function InviteContent({ params }: InvitePageProps) {
  const { code: rawCode } = await params;
  const code = parseInviteCode(rawCode);
  const [session, head, response, t] = await Promise.all([
    getAuthenticatedSession(),
    headers(),
    getSoloInviteView(code),
    getTranslations("challenge.invite"),
  ]);
  if (response.status === "unavailable" || response.status === "auth") {
    return (
      <main className="mx-auto max-w-xl space-y-3 px-5 py-10">
        <h1 className="text-3xl font-bold">{t("unavailableTitle")}</h1>
        <p>{response.status === "auth" ? t("signInToReopen") : t("loadFailed")}</p>
      </main>
    );
  }
  return (
    <I18nClientProvider namespaces={["challenge"]}>
      <InviteReceiverView
        code={code ?? ""}
        userId={session.accessToken || session.refreshToken ? session.userId : undefined}
        embedded={/zalo|fban|fbav|messenger|instagram/i.test(head.get("user-agent") ?? "")}
        invite={response.status === "open" ? response.invite : null}
      />
    </I18nClientProvider>
  );
}

export default async function InvitePage({ params }: InvitePageProps) {
  const t = await getTranslations("challenge.invite");
  return (
    <Suspense
      fallback={
        <p role="status" className="p-5">
          {t("loading")}
        </p>
      }
    >
      <InviteContent params={params} />
    </Suspense>
  );
}
