"use client";

import { BadgeCheck, MoreHorizontal } from "lucide-react";
import { useTranslations } from "next-intl";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useRef } from "react";

import {
  cacheCurrentSocialUser,
  cacheFeedItem,
  preloadThreadComments,
  useCachedFeedItem,
} from "../lib/post-cache";
import type { FeedItemVM } from "../model/social.types";
import { listCommentsAction } from "../server/social-actions";
import { PostCaption } from "./post-caption";
import { ReactionBar } from "./reaction-bar";
import { SponsoredCardBody } from "./sponsored-card-body";
import { WorkoutSummaryCard } from "./workout-summary-card";

interface Props {
  item: FeedItemVM;
  currentUserId?: string;
  currentUserName?: string;
  currentUserAvatarUrl?: string;
}

function timeAgo(iso: string, t: ReturnType<typeof useTranslations<"social.feed">>): string {
  const diff = Date.now() - new Date(iso).getTime();
  const mins = Math.floor(diff / 60000);
  if (mins < 1) return t("timeJustNow");
  if (mins < 60) return t("timeMinutes", { count: mins });
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return t("timeHours", { count: hrs });
  return t("timeDays", { count: Math.floor(hrs / 24) });
}

export function FeedCard({ item, currentUserId, currentUserName, currentUserAvatarUrl }: Props) {
  const t = useTranslations("social.feed");
  const router = useRouter();
  const preloadedRef = useRef(false);
  const cachedItem = useCachedFeedItem(item.id);
  const effectiveItem = cachedItem ?? item;

  const avatarSrc =
    effectiveItem.authorAvatarUrl ||
    `https://ui-avatars.com/api/?name=${encodeURIComponent(effectiveItem.authorName)}&background=random`;

  const isSelf = currentUserId === effectiveItem.userId;
  const sponsored = item.itemType === "SPONSORED" ? item.sponsored : undefined;

  function preloadThread() {
    if (!effectiveItem.id) return;
    if (!preloadedRef.current) {
      preloadedRef.current = true;
      router.prefetch?.(`/community/posts/${effectiveItem.id}`);
    }
    void preloadThreadComments(effectiveItem.id, () => listCommentsAction(effectiveItem.id));
  }

  function handleNavigateToThread() {
    cacheFeedItem(effectiveItem);
    if (currentUserId) {
      cacheCurrentSocialUser({
        userId: currentUserId,
        name: currentUserName,
        avatarUrl: currentUserAvatarUrl,
      });
    }
    preloadThread();
    router.push(`/community/posts/${effectiveItem.id}`);
  }

  return (
    <article
      className={`flex gap-3.5 px-4 sm:px-6 py-4 transition-colors ${sponsored ? "sponsored-post" : "bg-white"}`}
      onMouseEnter={preloadThread}
      onTouchStart={preloadThread}
    >
      {/* 1. Avatar column (Exact 40x40 with Threads '+' badge) */}
      <div className="relative flex-shrink-0 self-start">
        <Link
          href={`/community/users/${item.userId}`}
          aria-label={t("profileAria", { name: item.authorName })}
          className="block active:scale-95 transition-transform"
        >
          <div className="relative h-10 w-10 overflow-hidden rounded-full ring-1 ring-neutral-200/80 bg-neutral-100">
            <Image
              src={avatarSrc}
              alt={item.authorName}
              fill
              sizes="40px"
              className="object-cover"
              unoptimized={avatarSrc.includes("ui-avatars.com")}
            />
          </div>
        </Link>
        {!isSelf && (
          <div
            aria-hidden="true"
            className="absolute -bottom-0.5 -right-0.5 flex h-4 w-4 items-center justify-center rounded-full bg-neutral-900 text-[11px] font-bold text-white ring-2 ring-white select-none pointer-events-none"
          >
            +
          </div>
        )}
      </div>

      {/* 2. Content column */}
      <div className="flex-1 min-w-0 pt-0.5">
        {/* Header row: Author Name, time, more options */}
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2 min-w-0">
            <Link
              href={`/community/users/${item.userId}`}
              className="truncate text-[14.5px] font-semibold text-neutral-900 hover:underline block leading-tight"
            >
              {item.authorName}
            </Link>
            {sponsored ? (
              <>
                <BadgeCheck
                  aria-label={t("verifiedPartner")}
                  className="sponsored-post__badge"
                  role="img"
                  size={15}
                />
                <span className="sponsored-post__label">{t("sponsored")}</span>
              </>
            ) : (
              <span className="text-xs text-neutral-400 font-normal select-none">
                {timeAgo(item.createdAt, t)}
              </span>
            )}
          </div>

          <button
            type="button"
            aria-label={t("moreOptions")}
            className="flex h-7 w-7 items-center justify-center rounded-full text-neutral-400 hover:bg-neutral-100 hover:text-neutral-700 active:scale-90 transition-all -mr-1 cursor-pointer"
          >
            <MoreHorizontal size={16} />
          </button>
        </div>

        {sponsored ? (
          <SponsoredCardBody onOpen={handleNavigateToThread} sponsored={sponsored} />
        ) : null}

        {/* Caption — clicking takes you to thread */}
        {!sponsored && item.caption && (
          <PostCaption
            caption={item.caption}
            className="mt-1 text-[14.5px] text-neutral-900 leading-relaxed whitespace-pre-line cursor-pointer"
            onOpen={handleNavigateToThread}
          />
        )}

        {/* Workout metrics card (if WORKOUT_ACTIVITY) */}
        {item.itemType === "WORKOUT_ACTIVITY" && item.workoutData && (
          <div onClick={handleNavigateToThread} className="cursor-pointer">
            <WorkoutSummaryCard data={item.workoutData} />
          </div>
        )}

        {/* Reaction Bar (Heart, Message, Send) */}
        <ReactionBar
          feedItemId={effectiveItem.id}
          initialReaction={effectiveItem.userReaction}
          initialCount={effectiveItem.reactionCount}
          commentCount={effectiveItem.commentCount}
          onCommentClick={handleNavigateToThread}
          onReactionChange={(nextReaction, nextCount) => {
            cacheFeedItem({
              ...effectiveItem,
              userReaction: nextReaction,
              reactionCount: nextCount,
            });
          }}
        />
      </div>
    </article>
  );
}
