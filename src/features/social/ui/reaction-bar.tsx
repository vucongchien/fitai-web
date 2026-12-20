"use client";

import { Heart, MessageCircle, Send } from "lucide-react";
import { useTranslations } from "next-intl";
import { useState } from "react";

import { hapticFeedback } from "@/shared/lib/haptic-feedback";

import type { ReactionType } from "../model/social.types";
import { reactTargetAction } from "../server/social-actions";

interface Props {
  feedItemId: string;
  initialReaction: ReactionType;
  initialCount: number;
  commentCount: number;
  onCommentClick?: () => void;
  onReactionChange?: (reaction: ReactionType, count: number) => void;
}

function formatSocialCount(num: number): string {
  if (!num || typeof num !== "number" || num <= 0) return "";
  if (num >= 1_000_000) {
    return (num / 1_000_000).toFixed(1).replace(".", ",") + "M";
  }
  if (num >= 1000) {
    return (num / 1000).toFixed(1).replace(".", ",") + "K";
  }
  return num.toString();
}

export function ReactionBar({
  feedItemId,
  initialReaction = "",
  initialCount = 0,
  commentCount = 0,
  onCommentClick,
  onReactionChange,
}: Props) {
  const t = useTranslations("social.reactions");
  const [current, setCurrent] = useState<ReactionType>(initialReaction);
  const [count, setCount] = useState(initialCount ?? 0);
  const [syncedProps, setSyncedProps] = useState({
    reaction: initialReaction,
    count: initialCount ?? 0,
  });
  const [pending, setPending] = useState(false);
  const [copied, setCopied] = useState(false);

  const normalizedInitialCount = initialCount ?? 0;
  if (
    !pending &&
    (syncedProps.reaction !== initialReaction || syncedProps.count !== normalizedInitialCount)
  ) {
    setSyncedProps({ reaction: initialReaction, count: normalizedInitialCount });
    setCurrent(initialReaction);
    setCount(normalizedInitialCount);
  }

  const isLiked =
    current === "LIKE" || current === "FIRE" || current === "MUSCLE" || current === "CLAP";

  const likeLabel = isLiked ? t("unlike") : t("like");
  const reactionText = formatSocialCount(count);
  const commentText = formatSocialCount(commentCount);

  async function handleToggleLike() {
    if (pending) return;

    hapticFeedback.repSuccess();

    const nextLiked = !isLiked;
    const prevCurrent = current;
    const prevCount = count;
    const nextCurrent: ReactionType = nextLiked ? "LIKE" : "";
    const nextCount = nextLiked ? prevCount + 1 : Math.max(0, prevCount - 1);

    setCurrent(nextCurrent);
    setCount(nextCount);
    onReactionChange?.(nextCurrent, nextCount);

    setPending(true);
    try {
      const res = await reactTargetAction(feedItemId, "LIKE");
      if (!res.success) {
        setCurrent(prevCurrent);
        setCount(prevCount);
        onReactionChange?.(prevCurrent, prevCount);
        return;
      }
      const authoritativeReaction = (res.currentReaction ?? "") as ReactionType;
      setCurrent(authoritativeReaction);
      if (typeof res.reactionCount === "number" && res.reactionCount > 0) {
        setCount(res.reactionCount);
        onReactionChange?.(authoritativeReaction, res.reactionCount);
      }
    } catch {
      setCurrent(prevCurrent);
      setCount(prevCount);
      onReactionChange?.(prevCurrent, prevCount);
    } finally {
      setPending(false);
    }
  }

  function handleShare() {
    hapticFeedback.repSuccess();
    if (typeof navigator !== "undefined" && navigator.clipboard) {
      void navigator.clipboard
        .writeText(window.location.origin + `/community/posts/${feedItemId}`)
        .catch(() => {});
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  }

  return (
    <div className="mt-2.5 -ml-2 flex items-center gap-5 text-neutral-800">
      {/* 1. Like / Heart */}
      <button
        type="button"
        aria-label={reactionText ? [likeLabel, reactionText].join(" ") : likeLabel}
        disabled={pending}
        onClick={handleToggleLike}
        className="group flex items-center gap-1.5 p-2 rounded-full hover:bg-neutral-50 active:scale-80 transition-all duration-150"
      >
        <Heart
          size={19}
          strokeWidth={1.9}
          className={[
            "transition-colors duration-150",
            isLiked
              ? "fill-red-500 text-red-500 scale-105"
              : "text-neutral-900 group-hover:text-red-500",
          ].join(" ")}
        />
        {count > 0 && (
          <span
            className={[
              "text-xs font-medium tracking-tight",
              isLiked ? "text-red-500 font-semibold" : "text-neutral-600",
            ].join(" ")}
          >
            {reactionText}
          </span>
        )}
      </button>

      {/* 2. Comment */}
      <button
        type="button"
        aria-label={commentText ? [t("comments"), commentText].join(" ") : t("comments")}
        onClick={() => {
          hapticFeedback.repSuccess();
          onCommentClick?.();
        }}
        className="group flex items-center gap-1.5 p-2 rounded-full hover:bg-neutral-50 active:scale-80 transition-all duration-150"
      >
        <MessageCircle
          size={19}
          strokeWidth={1.9}
          className="text-neutral-900 group-hover:text-neutral-600"
        />
        {commentCount > 0 && (
          <span className="text-xs font-medium text-neutral-600 tracking-tight">{commentText}</span>
        )}
      </button>

      {/* 3. Share / Send */}
      <button
        type="button"
        aria-label={t("share")}
        onClick={handleShare}
        className="group relative flex items-center gap-1.5 p-2 rounded-full hover:bg-neutral-50 active:scale-80 transition-all duration-150"
      >
        <Send
          size={18}
          strokeWidth={1.9}
          className="text-neutral-900 -rotate-12 group-hover:text-neutral-600"
        />
        {copied && (
          <span className="absolute -top-7 left-1/2 -translate-x-1/2 whitespace-nowrap rounded-md bg-neutral-900 px-2 py-0.5 text-[10px] font-medium text-white shadow-md">
            {t("linkCopied")}
          </span>
        )}
      </button>
    </div>
  );
}
