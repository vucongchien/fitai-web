"use client";

import { Loader2, Search } from "lucide-react";
import { useTranslations } from "next-intl";
import { useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";

import type { ActivityFeedVM } from "../model/social.types";
import { fetchMoreFeedAction } from "../server/social-actions";
import { FeedList } from "./feed-list";
import { PostSearch } from "./post-search";

interface Props {
  data: ActivityFeedVM;
  currentUserId?: string;
  currentUserName?: string;
  currentUserAvatarUrl?: string;
}

type FeedTab = "all" | "following";

export function CommunityView({
  data,
  currentUserId,
  currentUserName,
  currentUserAvatarUrl,
}: Props) {
  const t = useTranslations("social");
  const [activeTab, setActiveTab] = useState<FeedTab>("all");
  const [followingFeed, setFollowingFeed] = useState<ActivityFeedVM | null>(null);
  const [loadingFollowing, setLoadingFollowing] = useState(false);
  const router = useRouter();
  const searchParams = useSearchParams();
  const searchOpen = searchParams.get("search") === "posts";

  const handleTabChange = async (tab: FeedTab) => {
    if (tab === activeTab) return;
    setActiveTab(tab);

    if (tab === "following" && followingFeed === null) {
      setLoadingFollowing(true);
      try {
        const res = await fetchMoreFeedAction("", "following");
        setFollowingFeed(res);
      } finally {
        setLoadingFollowing(false);
      }
    }
  };

  const tabBar = (
    <div className="flex items-stretch border-b border-neutral-100 bg-white">
      <div
        role="tablist"
        aria-label={t("community.feedFilterAria")}
        className="grid min-w-0 flex-1 grid-cols-2"
      >
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === "all"}
          onClick={() => handleTabChange("all")}
          className={[
            "relative min-h-12 text-sm font-semibold transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-[-3px] focus-visible:outline-action",
            activeTab === "all" ? "text-neutral-900" : "text-neutral-500 hover:text-neutral-800",
          ].join(" ")}
        >
          {t("community.forYou")}
          {activeTab === "all" && (
            <span className="absolute bottom-0 left-1/2 h-[3px] w-10 -translate-x-1/2 rounded-t-full bg-action" />
          )}
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === "following"}
          onClick={() => handleTabChange("following")}
          className={[
            "relative min-h-12 text-sm font-semibold transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-[-3px] focus-visible:outline-action",
            activeTab === "following"
              ? "text-neutral-900"
              : "text-neutral-500 hover:text-neutral-800",
          ].join(" ")}
        >
          {t("community.following")}
          {activeTab === "following" && (
            <span className="absolute bottom-0 left-1/2 h-[3px] w-10 -translate-x-1/2 rounded-t-full bg-action" />
          )}
        </button>
      </div>
    </div>
  );

  const header = (
    <div className="bg-white md:flex md:min-h-16 md:items-center md:justify-between md:px-6 md:pt-2">
      <h1 className="sr-only md:not-sr-only md:text-xl md:font-bold md:text-neutral-900 md:tracking-tight">
        {t("community.title")}
      </h1>
      {!searchOpen && (
        <button
          type="button"
          onClick={() => router.push("/community?search=posts")}
          aria-label={t("community.searchPosts")}
          className="hidden h-12 w-12 items-center justify-center rounded-full text-neutral-700 hover:bg-neutral-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-action md:flex"
        >
          <Search size={20} aria-hidden="true" />
        </button>
      )}
    </div>
  );

  if (searchOpen) {
    return (
      <>
        {header}
        <PostSearch onClose={() => router.replace("/community")} currentUserId={currentUserId} />
      </>
    );
  }

  if (activeTab === "following") {
    if (loadingFollowing || followingFeed === null) {
      return (
        <div className="w-full bg-white">
          {header}
          {tabBar}
          <div className="flex justify-center items-center py-16">
            <Loader2 className="h-5 w-5 animate-spin text-neutral-400" />
          </div>
        </div>
      );
    }

    return (
      <div className="w-full bg-white">
        {header}
        {tabBar}
        <FeedList
          key="following"
          initialItems={followingFeed.items}
          initialNextCursor={followingFeed.nextCursor}
          currentUserId={currentUserId}
          currentUserName={currentUserName}
          currentUserAvatarUrl={currentUserAvatarUrl}
          feedMode="following"
        />
      </div>
    );
  }

  return (
    <div className="w-full bg-white">
      {header}
      {tabBar}
      <FeedList
        key="all"
        initialItems={data.items}
        initialNextCursor={data.nextCursor}
        currentUserId={currentUserId}
        currentUserName={currentUserName}
        currentUserAvatarUrl={currentUserAvatarUrl}
        feedMode="all"
      />
    </div>
  );
}
