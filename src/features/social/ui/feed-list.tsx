"use client";

import { Loader2 } from "lucide-react";
import { useCallback, useState } from "react";

import { useAvatarAppearances } from "@/features/gamification/model/use-avatar-appearances";
import { FramedAvatar } from "@/features/gamification/ui/framed-avatar";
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
  currentUserAvatarUrl,
  profileUserId,
  feedMode = "all",
  header,
}: Props) {
  const [items, setItems] = useState<FeedItemVM[]>(initialItems);
  const appearances = useAvatarAppearances([currentUserId, ...items.map((item) => item.userId)]);
  const currentUserKey = currentUserId?.toLowerCase();
  const ownPost = items.find((item) => item.userId.toLowerCase() === currentUserKey);
  const ownName = currentUserName || ownPost?.authorName || "You";
  const ownAvatar = currentUserAvatarUrl || ownPost?.authorAvatarUrl;
  const ownFrame = currentUserKey ? appearances.get(currentUserKey)?.frameKey : undefined;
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
          <button
            type="button"
            onClick={() => setCreatePostOpen(true)}
            className="flex items-center gap-3 min-w-0 flex-1 cursor-pointer text-left"
          >
            <FramedAvatar name={ownName} src={ownAvatar} size="small" frameKey={ownFrame} />
            <span className="text-[14px] text-neutral-400 font-normal truncate hover:text-neutral-600 transition-colors">
              What&apos;s new?
            </span>
          </button>
          <button
            type="button"
            onClick={() => setCreatePostOpen(true)}
            className="flex-shrink-0 h-[34px] px-4 rounded-xl !border !border-solid !border-neutral-300 bg-transparent text-[13px] font-semibold text-neutral-900 hover:bg-neutral-50 active:scale-95 transition-all shadow-none cursor-pointer"
          >
            Post
          </button>
        </div>
      )}

      <CreatePostModal
        isOpen={createPostOpen}
        onClose={() => setCreatePostOpen(false)}
        userName={ownName}
        userAvatarUrl={ownAvatar}
        avatarFrameKey={ownFrame}
        onPostCreated={(newItem) => {
          setItems((prev) => [newItem, ...prev]);
          toast.success("Post published to community feed!");
        }}
      />

      {items.length === 0 && !loading && (
        <div className="py-16 text-center px-4">
          <p className="text-sm font-medium text-neutral-600">No posts yet.</p>
          <p className="mt-1 text-xs text-neutral-400">
            Follow more people to see their latest updates here.
          </p>
        </div>
      )}

      {items.map((item) => (
        <FeedCard
          key={item.id}
          item={item}
          frameKey={appearances.get(item.userId.toLowerCase())?.frameKey}
          currentUserId={currentUserId}
          currentUserName={ownName}
          currentUserAvatarUrl={ownAvatar}
        />
      ))}

      {cursor && (
        <div ref={sentinelRef} className="flex justify-center items-center py-6 bg-white">
          <Loader2 className="animate-spin text-neutral-400" size={22} />
        </div>
      )}

      {!cursor && items.length > 0 && (
        <div className="py-5 text-center text-xs text-neutral-400 bg-white">
          You're all caught up
        </div>
      )}
    </div>
  );
}
