import "@/app/globals.css";
import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { Suspense } from "react";

import { PartnerLanding } from "@/features/partner/ui/partner-landing";
import { getDisplayName } from "@/features/profile/server/get-display-name";
import { getAuthenticatedSession, isBrand } from "@/shared/auth/session";
import { I18nClientProvider } from "@/shared/i18n/client-provider";

export const metadata: Metadata = {
  title: "FITAI Partner Portal — Grow with the AI Fitness Community",
  description:
    "Official Brand Partner portal and onboarding application for the FITAI AI fitness ecosystem.",
};

async function PartnerLandingGate() {
  const [session, isBrandAccount, displayName] = await Promise.all([
    getAuthenticatedSession(),
    isBrand(),
    getDisplayName(),
  ]);

  return (
    <PartnerLanding
      isAuthenticated={Boolean(session.accessToken)}
      isBrandAccount={isBrandAccount}
      userName={displayName}
    />
  );
}

export default async function PartnerPage() {
  const t = await getTranslations("partner.page");
  return (
    <I18nClientProvider namespaces={["partner"]}>
      <Suspense
        fallback={
          <div className="min-h-screen bg-[var(--color-canvas)] flex items-center justify-center text-sm text-[var(--color-text-muted)]">
            {t("loading")}
          </div>
        }
      >
        <PartnerLandingGate />
      </Suspense>
    </I18nClientProvider>
  );
}
