import { cacheLife } from "next/cache";
import { Suspense } from "react";

import { getActivityFeed, getCurrentSocialUser } from "@/features/social/server/get-activity-feed";
import { CommunityView } from "@/features/social/ui/community-view";
import { FeedSkeleton } from "@/features/social/ui/feed-skeleton";
import { getAuthenticatedUserId } from "@/shared/auth/session";
import { I18nClientProvider } from "@/shared/i18n/client-provider";
import { PageTransition } from "@/shared/ui/page-transition";

export const metadata = { title: "Community — FITAI" };
export const prefetch = "partial";

// Private per-session cache with a 5-minute stale. Reactions stay current through the
// client post cache (useCachedFeedItem); createPostAction revalidates /community.
async function loadCommunityData() {
  "use cache: private";
  cacheLife("minutes");
  const currentUserId = await getAuthenticatedUserId();
  const [data, currentUser] = await Promise.all([
    getActivityFeed(),
    getCurrentSocialUser(currentUserId),
  ]);
  return { currentUserId, data, currentUser };
}

async function CommunityContent() {
  const { currentUserId, data, currentUser } = await loadCommunityData();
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
    <I18nClientProvider namespaces={["social"]}>
      <PageTransition className="w-full">
        <Suspense fallback={FEED_FALLBACK}>
          <CommunityContent />
        </Suspense>
      </PageTransition>
    </I18nClientProvider>
  );
}
