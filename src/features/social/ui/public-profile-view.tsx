"use client";

import { Settings, TrendingUp } from "lucide-react";
import { useTranslations } from "next-intl";
import Image from "next/image";
import Link from "next/link";
import { useState } from "react";

import type { ProfileGamificationOverviewVM } from "@/features/gamification/model/gamification.types";
import { ProfileAchievementsCard } from "@/features/gamification/ui/profile-achievements-card";
import { ProfileFriendsCard } from "@/features/gamification/ui/profile-friends-card";
import { ProfileStatsGrid } from "@/features/gamification/ui/profile-stats-grid";
import { TabButton } from "@/shared/ui/tab-button";
import { toast } from "@/shared/ui/toast";

import type { PublicProfileVM } from "../model/social.types";
import { FeedList } from "./feed-list";
import { FollowButton } from "./follow-button";

type Props = {
  profile: PublicProfileVM;
  currentUserId?: string;
  gamification?: ProfileGamificationOverviewVM;
};

function formatFollowers(count: number): string {
  if (count >= 1_000_000) {
    return (count / 1_000_000).toFixed(1).replace(".", ",") + "M";
  }
  if (count >= 1_000) {
    return (count / 1_000).toFixed(1).replace(".", ",") + "K";
  }
  return count.toString();
}

type TabKey = "overview" | "threads";

export function PublicProfileView({ profile, currentUserId, gamification }: Props) {
  const t = useTranslations("social.publicProfile");
  const { summary } = profile;
  const isOwnProfile = profile.userId === currentUserId;
  const [followerCount, setFollowerCount] = useState(summary.followerCount);
  const [activeTab, setActiveTab] = useState<TabKey>("overview");

  const avatarSrc =
    profile.authorAvatarUrl ||
    `https://ui-avatars.com/api/?name=${encodeURIComponent(profile.authorName)}&background=random`;

  async function handleShareProfile() {
    if (globalThis.window === undefined) {
      return;
    }
    const shareUrl = `${globalThis.location.origin}/community/users/${encodeURIComponent(profile.userId)}`;

    if (typeof navigator !== "undefined" && typeof navigator.share === "function") {
      try {
        await navigator.share({
          title: profile.authorName,
          url: shareUrl,
        });
        return;
      } catch (error) {
        if (error instanceof DOMException && error.name === "AbortError") {
          return;
        }
      }
    }

    if (typeof navigator !== "undefined" && navigator.clipboard?.writeText) {
      try {
        await navigator.clipboard.writeText(shareUrl);
        toast.success(t("linkCopied"));
      } catch {
        toast.error(t("copyFailed"));
      }
    }
  }

  const profileHeader = (
    <div className="bg-white">
      <div className="px-5 sm:px-6 pt-6 pb-4">
        <div className="flex items-start justify-between gap-4">
          <div className="flex-1 min-w-0">
            <h1 className="text-2xl sm:text-[28px] font-bold text-neutral-900 tracking-tight leading-tight">
              {profile.authorName}
            </h1>
          </div>

          <div className="relative h-20 w-20 sm:h-24 sm:w-24 flex-shrink-0 overflow-hidden rounded-full ring-1 ring-neutral-200/90 bg-neutral-100">
            <Image
              src={avatarSrc}
              alt={profile.authorName}
              fill
              sizes="96px"
              className="object-cover"
              unoptimized={avatarSrc.includes("ui-avatars.com")}
            />
          </div>
        </div>

        <div className="mt-4 flex items-center justify-between text-neutral-500">
          <span className="text-[14px] text-neutral-400 font-normal">
            {formatFollowers(followerCount)} {followerCount === 1 ? "follower" : "followers"}
          </span>

          {isOwnProfile && (
            <Link
              href="/settings"
              aria-label={t("accountSettings")}
              className="flex h-8 w-8 items-center justify-center rounded-full text-neutral-900 hover:bg-neutral-100 active:scale-90 transition-all cursor-pointer"
            >
              <Settings size={20} />
            </Link>
          )}
        </div>

        <div className="mt-4 flex items-center gap-3">
          {!isOwnProfile ? (
            <FollowButton
              targetUserId={profile.userId}
              initialIsFollowing={summary.isFollowing}
              className="flex-1"
              onFollowChange={(next) =>
                setFollowerCount((c) => (next ? c + 1 : Math.max(0, c - 1)))
              }
            />
          ) : (
            <>
              <Link
                href="/progress"
                className="flex-1 h-9 rounded-xl !border !border-solid !border-neutral-300 bg-transparent text-sm font-semibold text-neutral-900 hover:bg-neutral-50 active:scale-98 transition-all shadow-none cursor-pointer flex items-center justify-center gap-1.5"
              >
                <TrendingUp size={15} className="text-[var(--color-action)]" />
                {t("progress")}
              </Link>
              <Link
                href="/settings"
                className="flex-1 h-9 rounded-xl !border !border-solid !border-neutral-300 bg-transparent text-sm font-semibold text-neutral-900 hover:bg-neutral-50 active:scale-98 transition-all shadow-none cursor-pointer flex items-center justify-center"
              >
                {t("editProfile")}
              </Link>
              <button
                type="button"
                onClick={handleShareProfile}
                className="flex-1 h-9 rounded-xl !border !border-solid !border-neutral-300 bg-transparent text-sm font-semibold text-neutral-900 hover:bg-neutral-50 active:scale-98 transition-all shadow-none cursor-pointer flex items-center justify-center"
              >
                {t("shareProfile")}
              </button>
            </>
          )}
        </div>
      </div>

      {/* Profile Tab Navigation Bar */}
      <div className="flex border-b border-neutral-200 bg-white" role="tablist">
        {(
          [
            { key: "overview", label: "Overview" },
            { key: "threads", label: "Posts" },
          ] as const
        ).map((tab) => (
          <TabButton
            key={tab.key}
            active={activeTab === tab.key}
            onClick={() => setActiveTab(tab.key)}
          >
            {tab.label}
          </TabButton>
        ))}
      </div>
    </div>
  );

  return (
    <div className="w-full">
      {activeTab === "overview" ? (
        <div className="w-full bg-white">
          {profileHeader}
          <div className="space-y-5 pt-4 pb-6 px-5 sm:px-6 bg-white">
            {gamification && <ProfileStatsGrid stats={gamification.stats} />}
            {gamification && (
              <ProfileFriendsCard
                followers={gamification.followers}
                following={gamification.following}
                followerCount={gamification.followerCount}
                followingCount={gamification.followingCount}
              />
            )}
            {gamification && (
              <ProfileAchievementsCard
                badges={gamification.badges}
                totalUnlocked={gamification.totalUnlockedBadges}
                totalAvailable={gamification.totalAvailableBadges}
              />
            )}
          </div>
        </div>
      ) : (
        <FeedList
          initialItems={profile.feedItems}
          initialNextCursor={profile.feedNextCursor}
          currentUserId={currentUserId}
          profileUserId={profile.userId}
          header={profileHeader}
        />
      )}
    </div>
  );
}
