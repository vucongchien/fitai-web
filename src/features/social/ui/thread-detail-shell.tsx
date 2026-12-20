"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import { useParams } from "next/navigation";

import { BackButton } from "@/shared/ui/back-button";

import {
  cacheCurrentSocialUser,
  cacheFeedItem,
  getCachedComments,
  getCachedCurrentSocialUser,
  getCachedFeedItem,
  getMemoryCachedFeedItem,
  preloadThreadComments,
  setCachedComments,
  socialQueryKeys,
} from "../lib/post-cache";
import type { CommentVM } from "../model/social.types";
import { getThreadBootstrapAction, listCommentsAction } from "../server/social-actions";
import { SocialContainer } from "./social-container";
import { ThreadPageSkeleton } from "./thread-skeleton";
import { ThreadView } from "./thread-view";

export function ThreadDetailShell() {
  const t = useTranslations("social.threadDetail");
  const tCommon = useTranslations("common");
  const queryClient = useQueryClient();
  const params = useParams<{ postId: string }>();
  const postId = typeof params?.postId === "string" ? params.postId : "";

  const memoryPost = postId ? getMemoryCachedFeedItem(postId) : null;
  const cachedUser = getCachedCurrentSocialUser();
  const cachedComments = postId ? getCachedComments(postId) : null;

  const bootstrapQuery = useQuery({
    queryKey: socialQueryKeys.threadBootstrap(postId),
    queryFn: async () => {
      const storedPost = getCachedFeedItem(postId);
      const data = await getThreadBootstrapAction(postId);
      const resolvedPost = data.post ?? storedPost;
      if (resolvedPost) {
        cacheFeedItem(resolvedPost);
      }
      if (data.currentUserId) {
        cacheCurrentSocialUser({
          userId: data.currentUserId,
          name: data.currentUserName,
          avatarUrl: data.currentUserAvatar,
        });
      }
      return {
        ...data,
        post: resolvedPost,
      };
    },
    enabled: Boolean(postId) && (!memoryPost || !cachedUser?.userId),
    staleTime: 60_000,
  });

  const commentsQuery = useQuery({
    queryKey: socialQueryKeys.comments(postId),
    queryFn: () => preloadThreadComments(postId, () => listCommentsAction(postId)),
    initialData: cachedComments ?? undefined,
    enabled: Boolean(postId),
    staleTime: 30_000,
  });

  const post = memoryPost ?? bootstrapQuery.data?.post ?? null;
  const currentUserId = cachedUser?.userId ?? bootstrapQuery.data?.currentUserId;
  const currentUserAvatar = cachedUser?.avatarUrl ?? bootstrapQuery.data?.currentUserAvatar;
  const currentUserName = cachedUser?.name ?? bootstrapQuery.data?.currentUserName;

  function handleCommentsMutated(nextComments: CommentVM[]) {
    if (!postId) return;
    const nextData = {
      comments: nextComments,
      nextCursor: commentsQuery.data?.nextCursor ?? "",
    };
    setCachedComments(postId, nextData);
    queryClient.setQueryData(socialQueryKeys.comments(postId), nextData);
  }

  if (!post && bootstrapQuery.isPending) {
    return <ThreadPageSkeleton />;
  }

  if (!post) {
    return (
      <div className="max-w-[620px] w-full mx-auto p-8 text-center bg-white rounded-2xl border border-neutral-200">
        <p className="text-base font-semibold text-neutral-800">{t("notFoundTitle")}</p>
        <p className="text-sm text-neutral-400 mt-1">{t("notFoundDescription")}</p>
        <BackButton
          fallbackHref="/community"
          className="mt-4 inline-block px-4 py-2 text-sm font-semibold text-white bg-neutral-900 rounded-full cursor-pointer hover:bg-neutral-800 transition-colors w-auto h-auto"
        >
          {t("backToCommunity")}
        </BackButton>
      </div>
    );
  }

  return (
    <div className="max-w-[640px] w-full mx-auto">
      <div className="mb-3 flex items-center gap-4 px-4 sm:px-0">
        <BackButton fallbackHref="/community" ariaLabel={tCommon("back")} />
        <h1 className="text-[17px] font-bold text-neutral-900 leading-tight">
          {tCommon("meta.thread")}
        </h1>
      </div>

      <SocialContainer hasDividers={false}>
        <ThreadView
          post={post}
          initialComments={commentsQuery.data?.comments ?? []}
          isLoadingComments={commentsQuery.isPending}
          commentsError={commentsQuery.isError}
          onRetryComments={() => void commentsQuery.refetch()}
          onCommentsMutated={handleCommentsMutated}
          currentUserId={currentUserId}
          currentUserAvatar={currentUserAvatar}
          currentUserName={currentUserName}
        />
      </SocialContainer>
    </div>
  );
}
