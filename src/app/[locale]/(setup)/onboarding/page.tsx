import "@/app/globals.css";
import { createClient } from "@connectrpc/connect";
import { getTranslations } from "next-intl/server";
import { Suspense } from "react";

import { formValuesFromProfile } from "@/features/onboarding/domain/onboarding-mapper";
import { onboardingDefaults } from "@/features/onboarding/domain/onboarding-schema";
import type { OnboardingFormValues } from "@/features/onboarding/domain/onboarding-schema";
import { OnboardingFlow } from "@/features/onboarding/ui/onboarding-flow";
import { ProfileService } from "@/shared/api/gen/contracts/supporting/profile/v1/service/profile_service_pb";
import { createServerTransport } from "@/shared/api/server/transport";
import { getAccessToken, getAuthenticatedUserId } from "@/shared/auth/session";
import { I18nClientProvider } from "@/shared/i18n/client-provider";
import { BrandMark } from "@/shared/ui/brand-mark";
import { PageTransition } from "@/shared/ui/page-transition";

export const metadata = { title: "Set up your plan" };

/** Only same-site paths: "from" never sends the athlete to another origin. */
function safeReturnPath(from: string | string[] | undefined): string {
  const path = Array.isArray(from) ? from[0] : from;
  return path && path.startsWith("/") && !path.startsWith("//") ? path : "/home";
}

async function loadStoredProfile(): Promise<{
  userId: string;
  values: OnboardingFormValues;
  missing: string[];
}> {
  const userId = (await getAuthenticatedUserId().catch(() => "")) || "";
  if (!process.env.FITAI_RPC_URL || !userId) {
    return { userId, values: onboardingDefaults, missing: [] };
  }
  try {
    const client = createClient(ProfileService, createServerTransport(await getAccessToken()));
    const profile = await client.getProfile({ userId });
    return {
      userId,
      values: formValuesFromProfile(profile, onboardingDefaults),
      missing: [...profile.missingFields],
    };
  } catch {
    // No profile yet (registration still being processed): start empty; the first save creates it.
    return { userId, values: onboardingDefaults, missing: [] };
  }
}

async function OnboardingContent({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const params = await searchParams;
  const { userId, values, missing } = await loadStoredProfile();
  return (
    <OnboardingFlow
      // A fresh instance per server render: Next may reveal the one it kept from a past visit.
      key={crypto.randomUUID()}
      initialValues={values}
      missing={missing}
      resume={params.resume === "1"}
      returnTo={safeReturnPath(params.from)}
      userId={userId}
    />
  );
}

export default async function OnboardingPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const t = await getTranslations("onboarding");
  return (
    <I18nClientProvider namespaces={["onboarding", "settings"]}>
      <PageTransition className="setup-page">
        <header className="setup-header">
          <BrandMark href="/login" />
          <span>{t("headerNote")}</span>
        </header>
        <main className="setup-main">
          <Suspense
            fallback={
              <div
                aria-busy="true"
                aria-label={t("loadingAnswers")}
                className="skeleton-box h-72 w-full rounded-[14px] bg-[var(--color-surface-subtle)]"
              />
            }
          >
            <OnboardingContent searchParams={searchParams} />
          </Suspense>
        </main>
      </PageTransition>
    </I18nClientProvider>
  );
}
