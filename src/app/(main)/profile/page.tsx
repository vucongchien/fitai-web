import { redirect } from "next/navigation";
import { Suspense } from "react";

import { getUserGamificationOverview } from "@/features/gamification/server/get-gamification";
import { getProfileData } from "@/features/profile/server/get-profile-data";
import type { PublicProfileVM } from "@/features/social/model/social.types";
import { getPublicProfile } from "@/features/social/server/get-public-profile";
import { ProfileTabbedSkeleton } from "@/features/social/ui/profile-tabbed-skeleton";
import { PublicProfileView } from "@/features/social/ui/public-profile-view";
import { getAuthenticatedUserId } from "@/shared/auth/session";
import { ScopedI18nProvider } from "@/shared/i18n/scoped-provider";
import { getLocalizedMetadata } from "@/shared/i18n/server";
import { PageTransition } from "@/shared/ui/page-transition";

export const generateMetadata = () => getLocalizedMetadata("profile");

async function ProfileSection() {
  const userId = await getAuthenticatedUserId();
  if (!userId) {
    redirect("/login");
  }

  const [profileData, publicProfileRes, gamification] = await Promise.all([
    getProfileData(),
    getPublicProfile(userId).catch(() => null),
    getUserGamificationOverview(userId, true),
  ]);

  const profile: PublicProfileVM = publicProfileRes || {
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

  return <PublicProfileView profile={profile} currentUserId={userId} gamification={gamification} />;
}

export default function ProfilePage() {
  return (
    <PageTransition className="w-full">
      <Suspense fallback={<ProfileTabbedSkeleton />}>
        <ScopedI18nProvider namespaces={["common", "profile", "social"]}>
          <ProfileSection />
        </ScopedI18nProvider>
      </Suspense>
    </PageTransition>
  );
}
