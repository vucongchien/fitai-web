import { createTranslator, type AbstractIntlMessages } from "next-intl";
import { notFound } from "next/navigation";
import { Suspense } from "react";

import { getUserGamificationOverview } from "@/features/gamification/server/get-gamification";
import { getPublicProfile } from "@/features/social/server/get-public-profile";
import { ProfileTabbedSkeleton } from "@/features/social/ui/profile-tabbed-skeleton";
import { PublicProfileView } from "@/features/social/ui/public-profile-view";
import { getAuthenticatedUserId } from "@/shared/auth/session";
import { loadNamespaceMessages } from "@/shared/i18n/load-messages";
import { ScopedI18nProvider } from "@/shared/i18n/scoped-provider";
import { getLocalizedMetadata, getRequestLocale } from "@/shared/i18n/server";
import { BackButton } from "@/shared/ui/back-button";
import { PageTransition } from "@/shared/ui/page-transition";

export const generateMetadata = () => getLocalizedMetadata("userProfile");

async function ProfileHeader() {
  const locale = await getRequestLocale();
  const messages = await loadNamespaceMessages(locale, ["social"]);
  const t = createTranslator({
    locale,
    messages: messages as AbstractIntlMessages,
    namespace: "social",
  });

  return (
    <header className="focused-header border-b border-neutral-200/80">
      <BackButton
        ariaLabel={t("profile.backToCommunity")}
        className="focused-header__back"
        fallbackHref="/community"
      />
      <span className="font-bold text-sm text-neutral-800">{t("profile.athleteProfile")}</span>
      <span className="focused-header__spacer" />
    </header>
  );
}

async function ProfileContent({ paramsPromise }: { paramsPromise: Promise<{ userId: string }> }) {
  const { userId } = await paramsPromise;

  const [profile, currentUserId] = await Promise.all([
    getPublicProfile(userId).catch(() => null),
    getAuthenticatedUserId(),
  ]);

  if (!profile) {
    notFound();
  }

  const isOwnProfile = Boolean(currentUserId) && currentUserId === userId;
  const gamification = await getUserGamificationOverview(userId, isOwnProfile);

  return (
    <ScopedI18nProvider namespaces={["common", "social", "profile"]}>
      <PublicProfileView
        profile={profile}
        currentUserId={currentUserId}
        gamification={gamification}
      />
    </ScopedI18nProvider>
  );
}

const HEADER_FALLBACK = (
  <header className="focused-header border-b border-neutral-200/80">
    <BackButton
      ariaLabel="Back to community"
      className="focused-header__back"
      fallbackHref="/community"
    />
    <span className="font-bold text-sm text-neutral-800">Athlete Profile</span>
    <span className="focused-header__spacer" />
  </header>
);
const PROFILE_FALLBACK = <ProfileTabbedSkeleton />;

export default function PublicProfilePage({ params }: { params: Promise<{ userId: string }> }) {
  return (
    <PageTransition className="min-h-screen bg-white sm:bg-canvas px-0 sm:px-4 pt-0 sm:pt-4 pb-8">
      <div className="w-full max-w-[640px] mx-auto bg-white overflow-hidden shadow-none rounded-none border-0 sm:rounded-[24px] sm:border sm:border-neutral-300">
        <Suspense fallback={HEADER_FALLBACK}>
          <ProfileHeader />
        </Suspense>

        <Suspense fallback={PROFILE_FALLBACK}>
          <ProfileContent paramsPromise={params} />
        </Suspense>
      </div>
    </PageTransition>
  );
}
