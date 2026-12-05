"use client";

import { Loader2, Search } from "lucide-react";
import { useTranslations } from "next-intl";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";

import { cn } from "@/shared/lib/cn";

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
  const t = useTranslations("social.community");
  const feedTabs = [
    { value: "all", label: t("forYou") },
    { value: "following", label: t("following") },
  ] as const;
  const [activeTab, setActiveTab] = useState<FeedTab>("all");
  const [followingFeed, setFollowingFeed] = useState<ActivityFeedVM | null>(null);
  const [loadingFollowing, setLoadingFollowing] = useState(false);
  const router = useRouter();
  const searchParams = useSearchParams();
  const searchOpen = searchParams.get("search") === "posts";

  const handleTabChange = async (tab: FeedTab) => {
    if (tab === activeTab) {
      return;
    }
    setActiveTab(tab);

    if (tab === "following" && followingFeed === null && !loadingFollowing) {
      setLoadingFollowing(true);
      try {
        const res = await fetchMoreFeedAction("", "following");
        setFollowingFeed(res);
      } finally {
        setLoadingFollowing(false);
      }
    }
  };

  const feed = activeTab === "following" ? followingFeed : data;
  const feedContent = feed ? (
    <FeedList
      key={activeTab}
      initialItems={feed.items}
      initialNextCursor={feed.nextCursor}
      currentUserId={currentUserId}
      currentUserName={currentUserName}
      currentUserAvatarUrl={currentUserAvatarUrl}
      feedMode={activeTab}
    />
  ) : (
    <div className="flex items-center justify-center py-16" aria-busy="true">
      <Loader2 className="size-5 animate-spin text-neutral-400 motion-reduce:animate-none" />
    </div>
  );

  return (
    <div className="w-full bg-white">
      <header className="border-b border-neutral-200 px-4 sm:px-6">
        <div className="flex min-h-16 flex-wrap items-center justify-between gap-x-3 gap-y-2 py-2">
          <h1 className="font-display text-xl font-extrabold tracking-tight text-neutral-950 sm:text-2xl">
            {t("title")}
          </h1>
          {!searchOpen && (
            <Link
              href="/community?search=posts"
              scroll={false}
              className="inline-flex min-h-12 items-center gap-2 rounded-xl border border-neutral-300 bg-white px-3 text-sm font-medium text-neutral-700 transition-colors hover:border-neutral-400 hover:text-neutral-950 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-action sm:px-4"
            >
              <Search size={18} aria-hidden="true" />
              {t("searchPosts")}
            </Link>
          )}
        </div>
        {!searchOpen && (
          <fieldset className="flex min-w-0 flex-wrap gap-x-2">
            <legend className="sr-only">{t("feedFilterAria")}</legend>
            {feedTabs.map(({ value, label }) => (
              <button
                key={value}
                type="button"
                aria-pressed={activeTab === value}
                onClick={() => void handleTabChange(value)}
                className={cn(
                  "relative min-h-12 cursor-pointer px-3 text-sm font-semibold transition-colors focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-action",
                  activeTab === value
                    ? "text-action after:absolute after:inset-x-3 after:bottom-0 after:h-0.5 after:rounded-t-full after:bg-action"
                    : "text-neutral-600 hover:text-neutral-950",
                )}
              >
                {label}
              </button>
            ))}
          </fieldset>
        )}
      </header>
      {searchOpen ? (
        <PostSearch
          onClose={() => router.replace("/community", { scroll: false })}
          currentUserId={currentUserId}
        />
      ) : (
        feedContent
      )}
    </div>
  );
}
