import { createClient } from "@connectrpc/connect";
import { createTranslator } from "next-intl";
import { Suspense } from "react";

import { formValuesFromProfile } from "@/features/onboarding/domain/onboarding-mapper";
import { onboardingDefaults } from "@/features/onboarding/domain/onboarding-schema";
import type { OnboardingFormValues } from "@/features/onboarding/domain/onboarding-schema";
import { OnboardingFlow } from "@/features/onboarding/ui/onboarding-flow";
import { ProfileService } from "@/shared/api/gen/contracts/supporting/profile/v1/service/profile_service_pb";
import { createServerTransport } from "@/shared/api/server/transport";
import { getAccessToken, getAuthenticatedUserId } from "@/shared/auth/session";
import { LanguageTogglePill } from "@/shared/i18n/language-toggle-pill";
import { loadNamespaceMessages } from "@/shared/i18n/load-messages";
import { ScopedI18nProvider } from "@/shared/i18n/scoped-provider";
import { getLocalizedMetadata, getRequestLocale } from "@/shared/i18n/server";
import { BrandMark } from "@/shared/ui/brand-mark";
import { PageTransition } from "@/shared/ui/page-transition";

export const generateMetadata = () => getLocalizedMetadata("onboarding");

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
  const [locale, params, { userId, values, missing }] = await Promise.all([
    getRequestLocale(),
    searchParams,
    loadStoredProfile(),
  ]);
  const messages = await loadNamespaceMessages(locale, ["onboarding"]);
  const t = createTranslator({ locale, messages, namespace: "onboarding" });

  return (
    <PageTransition className="setup-page">
      <header className="setup-header">
        <BrandMark href="/login" />
        <div className="flex items-center gap-3">
          <span className="hidden sm:inline text-[0.76rem] font-bold tracking-[0.06em] text-[var(--color-text-muted)]">
            {t("page.tagline")}
          </span>
          <LanguageTogglePill />
        </div>
      </header>
      <main className="setup-main">
        <OnboardingFlow
          // A fresh instance per server render: Next may reveal the one it kept from a past visit.
          key={crypto.randomUUID()}
          initialValues={values}
          missing={missing}
          resume={params.resume === "1"}
          returnTo={safeReturnPath(params.from)}
          userId={userId}
        />
      </main>
    </PageTransition>
  );
}

const ONBOARDING_FALLBACK = (
  <PageTransition className="setup-page">
    <header className="setup-header">
      <BrandMark href="/login" />
    </header>
    <main className="setup-main">
      <div
        aria-busy="true"
        aria-label="Loading your answers"
        className="skeleton-box h-72 w-full rounded-[14px] bg-[var(--color-surface-subtle)]"
      />
    </main>
  </PageTransition>
);

export default function OnboardingPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  return (
    <Suspense fallback={ONBOARDING_FALLBACK}>
      <ScopedI18nProvider namespaces={["common", "onboarding"]}>
        <OnboardingContent searchParams={searchParams} />
      </ScopedI18nProvider>
    </Suspense>
  );
}
