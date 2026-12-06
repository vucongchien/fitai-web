import { getTranslations } from "next-intl/server";
import { cacheLife } from "next/cache";
import { notFound } from "next/navigation";
import { Suspense } from "react";

import { getUserGamificationOverview } from "@/features/gamification/server/get-gamification";
import { getPublicProfile } from "@/features/social/server/get-public-profile";
import { ProfileTabbedSkeleton } from "@/features/social/ui/profile-tabbed-skeleton";
import { PublicProfileView } from "@/features/social/ui/public-profile-view";
import { getAuthenticatedUserId } from "@/shared/auth/session";
import { I18nClientProvider } from "@/shared/i18n/client-provider";
import { BackButton } from "@/shared/ui/back-button";
import { PageTransition } from "@/shared/ui/page-transition";

export const metadata = { title: "Profile — FITAI" };

export const prefetch = "partial";

// Profile and stats load in parallel (they used to wait on each other). Private cache with a
// 5-minute stale; follow/unfollow revalidates this path.
async function loadPublicProfile(userId: string) {
  "use cache: private";
  cacheLife("minutes");
  const currentUserId = await getAuthenticatedUserId();
  const isOwnProfile = Boolean(currentUserId) && currentUserId === userId;
  const [profile, gamification] = await Promise.all([
    getPublicProfile(userId).catch(() => null),
    getUserGamificationOverview(userId, isOwnProfile),
  ]);
  return { profile, currentUserId, gamification };
}

async function ProfileContent({ paramsPromise }: { paramsPromise: Promise<{ userId: string }> }) {
  const { userId } = await paramsPromise;
  const { profile, currentUserId, gamification } = await loadPublicProfile(userId);

  if (!profile) {
    notFound();
  }

  return (
    <PublicProfileView
      profile={profile}
      currentUserId={currentUserId}
      gamification={gamification}
    />
  );
}

const PROFILE_FALLBACK = <ProfileTabbedSkeleton />;

export default async function PublicProfilePage({
  params,
}: {
  params: Promise<{ userId: string }>;
}) {
  const t = await getTranslations("social.publicProfile");
  return (
    <I18nClientProvider namespaces={["social", "profile"]}>
      <PageTransition className="min-h-screen bg-white sm:bg-canvas px-0 sm:px-4 pt-0 sm:pt-4 pb-8">
        <div className="w-full max-w-[640px] mx-auto bg-white overflow-hidden shadow-none rounded-none border-0 sm:rounded-[24px] sm:border sm:border-neutral-300">
          <header className="focused-header border-b border-neutral-200/80">
            <BackButton
              ariaLabel="Back to community"
              className="focused-header__back"
              fallbackHref="/community"
            />
            <span className="font-bold text-sm text-neutral-800">{t("athleteProfile")}</span>
            <span className="focused-header__spacer" />
          </header>

          <Suspense fallback={PROFILE_FALLBACK}>
            <ProfileContent paramsPromise={params} />
          </Suspense>
        </div>
      </PageTransition>
    </I18nClientProvider>
  );
}
