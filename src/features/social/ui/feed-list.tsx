"use client";

import { Loader2 } from "lucide-react";
import { useTranslations } from "next-intl";
import Image from "next/image";
import { useCallback, useState } from "react";

import { toast } from "@/shared/ui/toast";

import type { FeedItemVM } from "../model/social.types";
import { fetchMoreFeedAction, fetchMoreProfileFeedAction } from "../server/social-actions";
import { CreatePostModal } from "./create-post-modal";
import { FeedCard } from "./feed-card";

interface Props {
  initialItems: FeedItemVM[];
  initialNextCursor: string;
  currentUserId?: string;
  currentUserName?: string;
  currentUserAvatarUrl?: string;
  profileUserId?: string;
  feedMode?: "all" | "following";
  header?: React.ReactNode;
}

export function FeedList({
  initialItems,
  initialNextCursor,
  currentUserId,
  currentUserName,
  currentUserAvatarUrl = "",
  profileUserId,
  feedMode = "all",
  header,
}: Props) {
  const t = useTranslations("social");
  const resolvedUserName = currentUserName ?? t("feed.you");
  const [items, setItems] = useState<FeedItemVM[]>(initialItems);
  const [cursor, setCursor] = useState(initialNextCursor);
  const [loading, setLoading] = useState(false);
  const [createPostOpen, setCreatePostOpen] = useState(false);
  const loadMore = useCallback(async () => {
    if (!cursor || loading) return;
    setLoading(true);
    try {
      const res = profileUserId
        ? await fetchMoreProfileFeedAction(profileUserId, cursor)
        : await fetchMoreFeedAction(cursor, feedMode);
      setItems((prev) => [...prev, ...res.items]);
      setCursor(res.nextCursor);
    } finally {
      setLoading(false);
    }
  }, [cursor, loading, profileUserId, feedMode]);

  const sentinelRef = useCallback(
    (node: HTMLDivElement | null) => {
      if (!node) return;
      const observer = new IntersectionObserver(
        (entries) => {
          if (entries[0]?.isIntersecting) {
            loadMore();
          }
        },
        { rootMargin: "250px" },
      );
      observer.observe(node);
      return () => observer.disconnect();
    },
    [loadMore],
  );

  return (
    <div className="w-full bg-white divide-y divide-neutral-100">
      {header}

      {!profileUserId && !header && (
        <div className="flex items-center justify-between px-4 sm:px-6 py-3.5 bg-white">
          <div
            onClick={() => setCreatePostOpen(true)}
            className="flex items-center gap-3 min-w-0 flex-1 cursor-pointer"
          >
            <div className="relative h-10 w-10 overflow-hidden rounded-full ring-1 ring-neutral-200 bg-neutral-100 flex-shrink-0 flex items-center justify-center">
              {currentUserAvatarUrl ? (
                <Image
                  src={currentUserAvatarUrl}
                  alt={resolvedUserName}
                  fill
                  sizes="40px"
                  className="object-cover"
                />
              ) : (
                <span className="text-sm font-semibold text-neutral-600">
                  {resolvedUserName.charAt(0).toUpperCase()}
                </span>
              )}
            </div>
            <span className="text-[14px] text-neutral-400 font-normal truncate hover:text-neutral-600 transition-colors">
              {t("feed.whatsNew")}
            </span>
          </div>
          <button
            type="button"
            onClick={() => setCreatePostOpen(true)}
            className="flex-shrink-0 h-[34px] px-4 rounded-xl !border !border-solid !border-neutral-300 bg-transparent text-[13px] font-semibold text-neutral-900 hover:bg-neutral-50 active:scale-95 transition-all shadow-none cursor-pointer"
          >
            {t("feed.post")}
          </button>
        </div>
      )}

      <CreatePostModal
        isOpen={createPostOpen}
        onClose={() => setCreatePostOpen(false)}
        userName={resolvedUserName}
        userAvatarUrl={currentUserAvatarUrl}
        onPostCreated={(newItem) => {
          setItems((prev) => [newItem, ...prev]);
          toast.success(t("feed.postPublished"));
        }}
      />

      {items.length === 0 && !loading && (
        <div className="py-16 text-center px-4">
          <p className="text-sm font-medium text-neutral-600">{t("feed.emptyTitle")}</p>
          <p className="mt-1 text-xs text-neutral-400">{t("feed.emptyDescription")}</p>
        </div>
      )}

      {items.map((item) => (
        <FeedCard
          key={item.id}
          item={item}
          currentUserId={currentUserId}
          currentUserName={resolvedUserName}
          currentUserAvatarUrl={currentUserAvatarUrl}
        />
      ))}

      {cursor && (
        <div ref={sentinelRef} className="flex justify-center items-center py-6 bg-white">
          <Loader2 className="animate-spin text-neutral-400" size={22} />
        </div>
      )}

      {!cursor && items.length > 0 && (
        <div className="py-5 text-center text-xs text-neutral-400 bg-white">
          {t("feed.allCaughtUp")}
        </div>
      )}
    </div>
  );
}
