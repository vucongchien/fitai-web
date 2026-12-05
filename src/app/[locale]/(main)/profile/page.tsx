import { cacheLife } from "next/cache";
import { redirect } from "next/navigation";
import { Suspense } from "react";

import { getUserGamificationOverview } from "@/features/gamification/server/get-gamification";
import { getProfileData } from "@/features/profile/server/get-profile-data";
import type { PublicProfileVM } from "@/features/social/model/social.types";
import { getPublicProfile } from "@/features/social/server/get-public-profile";
import { ProfileTabbedSkeleton } from "@/features/social/ui/profile-tabbed-skeleton";
import { PublicProfileView } from "@/features/social/ui/public-profile-view";
import { getAuthenticatedUserId } from "@/shared/auth/session";
import { I18nClientProvider } from "@/shared/i18n/client-provider";
import { PageTransition } from "@/shared/ui/page-transition";

export const metadata = { title: "Profile | FITAI" };
export const prefetch = "partial";

// Private per-session cache with a 5-minute stale, so the App Shell prefetch carries it.
async function loadOwnProfile(userId: string): Promise<{
  profile: PublicProfileVM;
  gamification: Awaited<ReturnType<typeof getUserGamificationOverview>>;
}> {
  "use cache: private";
  cacheLife("minutes");
  const [publicProfileRes, gamification] = await Promise.all([
    getPublicProfile(userId).catch(() => null),
    getUserGamificationOverview(userId, true),
  ]);
  if (publicProfileRes) {
    return { profile: publicProfileRes, gamification };
  }

  // Fallback only: getProfileData costs 4 RPCs plus one per personal record.
  const profileData = await getProfileData();
  const profile: PublicProfileVM = {
    userId,
    authorName: profileData.user.name,
    authorAvatarUrl: profileData.user.avatarUrl,
    summary: {
      userId,
      followerCount: gamification.followerCount,
      followingCount: gamification.followingCount,
      postCount: 0,
      isFollowing: false,
      fullName: profileData.user.name,
      avatarUrl: profileData.user.avatarUrl,
      role: "ATHLETE",
    },
    feedItems: [],
    feedNextCursor: "",
  };
  return { profile, gamification };
}

async function ProfileSection() {
  const userId = await getAuthenticatedUserId();
  if (!userId) {
    redirect("/login");
  }

  const { profile, gamification } = await loadOwnProfile(userId);
  return <PublicProfileView profile={profile} currentUserId={userId} gamification={gamification} />;
}

export default function ProfilePage() {
  return (
    <I18nClientProvider namespaces={["social", "profile"]}>
      <PageTransition className="w-full">
        <Suspense fallback={<ProfileTabbedSkeleton />}>
          <ProfileSection />
        </Suspense>
      </PageTransition>
    </I18nClientProvider>
  );
}
