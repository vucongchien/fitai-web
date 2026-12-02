import { Suspense } from "react";

import { getActivityFeed, getCurrentSocialUser } from "@/features/social/server/get-activity-feed";
import { CommunityView } from "@/features/social/ui/community-view";
import { FeedSkeleton } from "@/features/social/ui/feed-skeleton";
import { getAuthenticatedUserId } from "@/shared/auth/session";
import { PageTransition } from "@/shared/ui/page-transition";

export const metadata = { title: "Community — FITAI" };

async function CommunityContent() {
  const currentUserId = await getAuthenticatedUserId();
  const [data, currentUser] = await Promise.all([
    getActivityFeed(),
    getCurrentSocialUser(currentUserId),
  ]);
  return (
    <CommunityView
      data={data}
      currentUserId={currentUserId}
      currentUserName={currentUser.name}
      currentUserAvatarUrl={currentUser.avatarUrl}
    />
  );
}

const FEED_FALLBACK = <FeedSkeleton />;

export default function CommunityPage() {
  return (
    <PageTransition className="w-full">
      <Suspense fallback={FEED_FALLBACK}>
        <CommunityContent />
      </Suspense>
    </PageTransition>
  );
}
