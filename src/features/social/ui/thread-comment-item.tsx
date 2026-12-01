"use client";

import { Heart, MessageCircle, MoreHorizontal, Send, Trash2 } from "lucide-react";
import { useTranslations } from "next-intl";
import Image from "next/image";
import Link from "next/link";
import { useState } from "react";

import { hapticFeedback } from "@/shared/lib/haptic-feedback";

import { CommentVM } from "../model/social.types";

export interface ThreadCommentWithReplies extends CommentVM {
  replies?: ThreadCommentWithReplies[];
}

export function countDescendantReplies(comment: ThreadCommentWithReplies): number {
  if (!comment.replies || comment.replies.length === 0) return 0;
  let total = 0;
  for (const child of comment.replies) {
    total += 1 + countDescendantReplies(child);
  }
  return total;
}

type Props = {
  comment: ThreadCommentWithReplies;
  postAuthorId: string;
  currentUserId?: string;
  onReply: (targetComment: CommentVM) => void;
  onDelete?: (commentId: string) => void;
};

function useFormatTimeAgo() {
  const t = useTranslations("social");
  return (iso: string): string => {
    const diff = Date.now() - new Date(iso).getTime();
    const mins = Math.floor(diff / 60000);
    if (mins < 1) return t("feed.timeJustNow");
    if (mins < 60) return t("feed.timeMinutes", { count: mins });
    const hrs = Math.floor(mins / 60);
    if (hrs < 24) return t("feed.timeHours", { count: hrs });
    return t("feed.timeDays", { count: Math.floor(hrs / 24) });
  };
}

export function ThreadCommentItem({
  comment,
  postAuthorId,
  currentUserId,
  onReply,
  onDelete,
}: Props) {
  const t = useTranslations("social");
  const formatTimeAgo = useFormatTimeAgo();
  const [liked, setLiked] = useState(false);
  const [likeCount, setLikeCount] = useState(0);
  const [menuOpen, setMenuOpen] = useState(false);

  const isPostAuthor = comment.userId === postAuthorId;
  const isSelf = currentUserId === comment.userId;
  const totalReplyCount = countDescendantReplies(comment);
  const hasReplies = totalReplyCount > 0;

  const avatarSrc =
    comment.authorAvatarUrl ||
    `https://ui-avatars.com/api/?name=${encodeURIComponent(comment.authorName)}&background=random`;

  function handleLike() {
    hapticFeedback.repSuccess();
    const nextLiked = !liked;
    setLiked(nextLiked);
    setLikeCount((c) => (nextLiked ? c + 1 : Math.max(0, c - 1)));
  }

  return (
    <div className="relative pt-3 pb-2 border-t border-neutral-100 first:border-t-0">
      {/* Vertical connector line connecting parent to replies (Threads style) */}
      {hasReplies && (
        <div
          aria-hidden="true"
          className="absolute left-[18px] top-12 bottom-6 w-[2px] bg-neutral-200 pointer-events-none"
        />
      )}

      {/* Root comment row */}
      <div className="flex gap-3 relative z-10">
        {/* Avatar */}
        <Link
          href={`/community/users/${comment.userId}`}
          aria-label={t("feed.profileAria", { name: comment.authorName })}
          className="flex-shrink-0 self-start active:scale-95 transition-transform"
        >
          <div className="relative h-9 w-9 overflow-hidden rounded-full ring-1 ring-neutral-200/80 bg-neutral-100">
            <Image
              src={avatarSrc}
              alt={comment.authorName}
              fill
              sizes="36px"
              className="object-cover"
              unoptimized={avatarSrc.includes("ui-avatars.com")}
            />
          </div>
        </Link>

        {/* Comment body */}
        <div className="flex-1 min-w-0">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-1.5 flex-wrap">
              <Link
                href={`/community/users/${comment.userId}`}
                className="text-[13.5px] font-semibold text-neutral-900 hover:underline leading-tight"
              >
                {comment.authorName}
              </Link>
              {isPostAuthor && (
                <span className="text-[11px] font-medium text-neutral-400">
                  {t("thread.authorBadge")}
                </span>
              )}
              <span className="text-[11px] text-neutral-400">
                {formatTimeAgo(comment.createdAt)}
              </span>
            </div>

            {/* Actions dropdown / Delete */}
            <div className="relative">
              <button
                type="button"
                aria-label={t("thread.commentOptions")}
                onClick={() => setMenuOpen(!menuOpen)}
                className="flex h-6 w-6 items-center justify-center rounded-full text-neutral-400 hover:bg-neutral-100 hover:text-neutral-700 active:scale-90 transition-all cursor-pointer"
              >
                <MoreHorizontal size={14} />
              </button>

              {menuOpen && isSelf && onDelete && (
                <div className="absolute right-0 top-7 z-20 w-32 rounded-xl bg-white p-1 shadow-lg ring-1 ring-neutral-200/80">
                  <button
                    type="button"
                    onClick={() => {
                      setMenuOpen(false);
                      onDelete(comment.id);
                    }}
                    className="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-xs text-red-600 hover:bg-red-50 cursor-pointer"
                  >
                    <Trash2 size={13} />
                    <span>{t("thread.delete")}</span>
                  </button>
                </div>
              )}
            </div>
          </div>

          {/* Comment text */}
          <p className="mt-1 text-[13.5px] sm:text-[14px] text-neutral-800 leading-relaxed whitespace-pre-line">
            {comment.content}
          </p>

          {/* Action row (Heart, Reply, Share) */}
          <div className="mt-2 -ml-2 flex items-center gap-4 text-neutral-800">
            <button
              type="button"
              aria-label={t("thread.likeReply")}
              onClick={handleLike}
              className="flex items-center gap-1 p-1.5 rounded-full hover:bg-neutral-50 active:scale-90 transition-all cursor-pointer"
            >
              <Heart
                size={16}
                strokeWidth={1.8}
                className={liked ? "fill-red-500 text-red-500" : "text-neutral-700"}
              />
              {likeCount > 0 && (
                <span
                  className={`text-xs ${liked ? "text-red-500 font-semibold" : "text-neutral-500"}`}
                >
                  {likeCount}
                </span>
              )}
            </button>

            <button
              type="button"
              aria-label={t("thread.replyToComment")}
              onClick={() => onReply(comment)}
              className="flex items-center gap-1 p-1.5 rounded-full hover:bg-neutral-50 active:scale-90 transition-all cursor-pointer text-neutral-700 hover:text-neutral-900"
            >
              <MessageCircle size={16} strokeWidth={1.8} />
              {totalReplyCount > 0 && (
                <span className="text-xs text-neutral-500">{totalReplyCount}</span>
              )}
            </button>

            <button
              type="button"
              aria-label={t("thread.shareReply")}
              className="p-1.5 rounded-full hover:bg-neutral-50 active:scale-90 transition-all cursor-pointer text-neutral-700 hover:text-neutral-900"
            >
              <Send size={15} strokeWidth={1.8} className="-rotate-12" />
            </button>
          </div>
        </div>
      </div>

      {/* Child replies (Threads nested list) */}
      {hasReplies && (
        <div className="mt-3 space-y-3 pl-8 sm:pl-10">
          {comment.replies!.map((reply) => (
            <ThreadReplyItem
              key={reply.id}
              reply={reply}
              postAuthorId={postAuthorId}
              currentUserId={currentUserId}
              onReply={onReply}
              onDelete={onDelete}
            />
          ))}
        </div>
      )}
    </div>
  );
}

function ThreadReplyItem({
  reply,
  postAuthorId,
  currentUserId,
  onReply,
  onDelete,
  depth = 1,
}: {
  reply: ThreadCommentWithReplies;
  postAuthorId: string;
  currentUserId?: string;
  onReply: (targetComment: CommentVM) => void;
  onDelete?: (commentId: string) => void;
  depth?: number;
}) {
  const t = useTranslations("social");
  const formatTimeAgo = useFormatTimeAgo();
  const [liked, setLiked] = useState(false);
  const [likeCount, setLikeCount] = useState(0);
  const [menuOpen, setMenuOpen] = useState(false);

  const isPostAuthor = reply.userId === postAuthorId;
  const isSelf = currentUserId === reply.userId;
  const nestedCount = countDescendantReplies(reply);
  const hasNestedReplies = Boolean(reply.replies && reply.replies.length > 0);
  const canIndentNested = depth < 2;

  const avatarSrc =
    reply.authorAvatarUrl ||
    `https://ui-avatars.com/api/?name=${encodeURIComponent(reply.authorName)}&background=random`;

  function handleLike() {
    hapticFeedback.repSuccess();
    const nextLiked = !liked;
    setLiked(nextLiked);
    setLikeCount((c) => (nextLiked ? c + 1 : Math.max(0, c - 1)));
  }

  return (
    <div className="relative">
      {hasNestedReplies && canIndentNested && (
        <div
          aria-hidden="true"
          className="absolute left-[15px] top-10 bottom-4 w-[2px] bg-neutral-200 pointer-events-none"
        />
      )}

      <div className="flex gap-2.5 relative">
        {/* Elbow connector curve (Threads style) */}
        <div
          aria-hidden="true"
          className="absolute -left-[22px] -top-2 w-4 h-6 rounded-bl-xl border-l-2 border-b-2 border-neutral-200 pointer-events-none"
        />

        {/* Child Avatar */}
        <Link
          href={`/community/users/${reply.userId}`}
          aria-label={t("feed.profileAria", { name: reply.authorName })}
          className="flex-shrink-0 self-start active:scale-95 transition-transform"
        >
          <div className="relative h-8 w-8 overflow-hidden rounded-full ring-1 ring-neutral-200/80 bg-neutral-100">
            <Image
              src={avatarSrc}
              alt={reply.authorName}
              fill
              sizes="32px"
              className="object-cover"
              unoptimized={avatarSrc.includes("ui-avatars.com")}
            />
          </div>
        </Link>

        {/* Reply body */}
        <div className="flex-1 min-w-0">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-1.5 flex-wrap">
              <Link
                href={`/community/users/${reply.userId}`}
                className="text-[13px] font-semibold text-neutral-900 hover:underline leading-tight"
              >
                {reply.authorName}
              </Link>
              {isPostAuthor && (
                <span className="text-[11px] font-medium text-neutral-400">
                  {t("thread.authorBadge")}
                </span>
              )}
              <span className="text-[11px] text-neutral-400">
                {formatTimeAgo(reply.createdAt)}
              </span>
            </div>

            <div className="relative">
              <button
                type="button"
                aria-label={t("thread.replyOptions")}
                onClick={() => setMenuOpen(!menuOpen)}
                className="flex h-5 w-5 items-center justify-center rounded-full text-neutral-400 hover:bg-neutral-100 hover:text-neutral-700 active:scale-90 transition-all cursor-pointer"
              >
                <MoreHorizontal size={13} />
              </button>

              {menuOpen && isSelf && onDelete && (
                <div className="absolute right-0 top-6 z-20 w-32 rounded-xl bg-white p-1 shadow-lg ring-1 ring-neutral-200/80">
                  <button
                    type="button"
                    onClick={() => {
                      setMenuOpen(false);
                      onDelete(reply.id);
                    }}
                    className="flex w-full items-center gap-2 rounded-lg px-2 py-1 text-xs text-red-600 hover:bg-red-50 cursor-pointer"
                  >
                    <Trash2 size={12} />
                    <span>{t("thread.delete")}</span>
                  </button>
                </div>
              )}
            </div>
          </div>

          <p className="mt-0.5 text-[13px] sm:text-[13.5px] text-neutral-800 leading-relaxed whitespace-pre-line">
            {reply.content}
          </p>

          {/* Action row */}
          <div className="mt-1.5 -ml-2 flex items-center gap-3 text-neutral-800">
            <button
              type="button"
              aria-label={t("thread.likeReply")}
              onClick={handleLike}
              className="flex items-center gap-1 p-1 rounded-full hover:bg-neutral-50 active:scale-90 transition-all cursor-pointer"
            >
              <Heart
                size={15}
                strokeWidth={1.8}
                className={liked ? "fill-red-500 text-red-500" : "text-neutral-700"}
              />
              {likeCount > 0 && (
                <span
                  className={`text-[11px] ${liked ? "text-red-500 font-semibold" : "text-neutral-500"}`}
                >
                  {likeCount}
                </span>
              )}
            </button>

            <button
              type="button"
              aria-label={t("thread.replyToComment")}
              onClick={() => onReply(reply)}
              className="flex items-center gap-1 p-1 rounded-full hover:bg-neutral-50 active:scale-90 transition-all cursor-pointer text-neutral-700 hover:text-neutral-900"
            >
              <MessageCircle size={15} strokeWidth={1.8} />
              {nestedCount > 0 && (
                <span className="text-[11px] text-neutral-500">{nestedCount}</span>
              )}
            </button>

            <button
              type="button"
              aria-label={t("thread.shareReply")}
              className="p-1 rounded-full hover:bg-neutral-50 active:scale-90 transition-all cursor-pointer text-neutral-700 hover:text-neutral-900"
            >
              <Send size={14} strokeWidth={1.8} className="-rotate-12" />
            </button>
          </div>
        </div>
      </div>

      {hasNestedReplies && (
        <div className={`mt-3 space-y-3 ${canIndentNested ? "pl-7 sm:pl-9" : ""}`}>
          {reply.replies!.map((childReply) => (
            <ThreadReplyItem
              key={childReply.id}
              reply={childReply}
              postAuthorId={postAuthorId}
              currentUserId={currentUserId}
              onReply={onReply}
              onDelete={onDelete}
              depth={depth + 1}
            />
          ))}
        </div>
      )}
    </div>
  );
}
