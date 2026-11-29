"use client";

import { Loader2, Search } from "lucide-react";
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
  const [activeTab, setActiveTab] = useState<FeedTab>("all");
  const [followingFeed, setFollowingFeed] = useState<ActivityFeedVM | null>(null);
  const [loadingFollowing, setLoadingFollowing] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);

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
    <div
      role="tablist"
      aria-label="Community feed filter"
      className="grid grid-cols-2 border-b border-neutral-100 bg-white"
    >
      <button
        type="button"
        role="tab"
        aria-selected={activeTab === "all"}
        onClick={() => handleTabChange("all")}
        className={[
          "relative py-3 text-sm font-semibold transition-colors cursor-pointer",
          activeTab === "all" ? "text-neutral-900" : "text-neutral-400 hover:text-neutral-600",
        ].join(" ")}
      >
        For You
        {activeTab === "all" && (
          <span className="absolute bottom-0 left-1/4 right-1/4 h-[2px] rounded-full bg-neutral-900" />
        )}
      </button>
      <button
        type="button"
        role="tab"
        aria-selected={activeTab === "following"}
        onClick={() => handleTabChange("following")}
        className={[
          "relative py-3 text-sm font-semibold transition-colors cursor-pointer",
          activeTab === "following"
            ? "text-neutral-900"
            : "text-neutral-400 hover:text-neutral-600",
        ].join(" ")}
      >
        Following
        {activeTab === "following" && (
          <span className="absolute bottom-0 left-1/4 right-1/4 h-[2px] rounded-full bg-neutral-900" />
        )}
      </button>
    </div>
  );

  const header = (
    <div className="px-5 sm:px-6 pt-5 pb-3 border-b border-neutral-100 bg-white flex items-center justify-between">
      <h1 className="text-[17px] font-bold text-neutral-900 tracking-tight">For you</h1>
      <button
        type="button"
        onClick={() => setSearchOpen(true)}
        aria-label="Search posts"
        className="flex h-9 w-9 items-center justify-center rounded-full text-neutral-700 hover:bg-neutral-100 focus-visible:outline-2 focus-visible:outline-offset-2"
      >
        <Search size={20} aria-hidden="true" />
      </button>
    </div>
  );

  if (searchOpen) {
    return (
      <>
        {header}
        <PostSearch onClose={() => setSearchOpen(false)} currentUserId={currentUserId} />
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
