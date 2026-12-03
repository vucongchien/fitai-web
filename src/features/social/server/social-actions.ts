"use server";

import { createClient } from "@connectrpc/connect";
import { revalidatePath } from "next/cache";

import { getProfileData } from "@/features/profile/server/get-profile-data";
import { ReactionType as ProtoReactionType } from "@/shared/api/gen/contracts/supporting/social/v1/message/social_messages_pb";
import { SocialService } from "@/shared/api/gen/contracts/supporting/social/v1/service/social_service_pb";
import { createServerTransport } from "@/shared/api/server/transport";
import { getAccessToken, getAuthenticatedSession } from "@/shared/auth/session";

import { mapComment, mapFeedItem } from "../model/social.mapper";
import type { ActivityFeedVM, CommentVM, FeedItemVM } from "../model/social.types";
import { getFeedItemById } from "./get-feed-item";

/** Pages that render follow state or follower counts; only a viewed one re-renders. */
function revalidateFollowViews(followingId: string): void {
  try {
    revalidatePath(`/community/users/${followingId}`);
    revalidatePath("/profile");
    revalidatePath("/profile/friends");
    revalidatePath("/challenge/invite");
  } catch {
    // Outside a request context (unit tests): the follow itself already succeeded.
  }
}

async function getSocialClient() {
  const accessToken = await getAccessToken();
  if (!accessToken) throw new Error("Authentication required");
  return createClient(SocialService, createServerTransport(accessToken));
}

export async function followUserAction(
  followingId: string,
): Promise<{ success: boolean; message?: string }> {
  try {
    const client = await getSocialClient();
    const res = await client.followUser({ followingId });
    if (res.success) revalidateFollowViews(followingId);
    return { success: res.success, message: res.message };
  } catch (error: any) {
    console.error("[followUserAction]", error?.message);
    return { success: false, message: error?.message ?? "Failed to follow" };
  }
}

export async function unfollowUserAction(
  followingId: string,
): Promise<{ success: boolean; message?: string }> {
  try {
    const client = await getSocialClient();
    const res = await client.unfollowUser({ followingId });
    if (res.success) revalidateFollowViews(followingId);
    return { success: res.success, message: res.message };
  } catch (error: any) {
    console.error("[unfollowUserAction]", error?.message);
    return { success: false, message: error?.message ?? "Failed to unfollow" };
  }
}

function toReactionEnum(type: string): ProtoReactionType {
  switch (type) {
    case "LIKE":
      return ProtoReactionType.LIKE;
    case "FIRE":
      return ProtoReactionType.FIRE;
    case "MUSCLE":
      return ProtoReactionType.MUSCLE;
    case "CLAP":
      return ProtoReactionType.CLAP;
    default:
      return ProtoReactionType.UNSPECIFIED;
  }
}

export async function reactTargetAction(
  feedItemId: string,
  reactionType: string,
): Promise<{ success: boolean; currentReaction: string; reactionCount: number }> {
  try {
    const client = await getSocialClient();
    const res = await client.reactTarget({
      feedItemId,
      reactionType: toReactionEnum(reactionType),
    });
    return {
      success: res.success,
      currentReaction: res.currentReaction,
      reactionCount: res.reactionCount,
    };
  } catch (error: any) {
    console.error("[reactTargetAction]", error?.message);
    return { success: false, currentReaction: "", reactionCount: 0 };
  }
}

export async function listCommentsAction(
  feedItemId: string,
  cursor = "",
): Promise<{ comments: CommentVM[]; nextCursor: string }> {
  try {
    const accessToken = await getAccessToken();
    if (!process.env.FITAI_RPC_URL) return { comments: [], nextCursor: "" };
    const client = accessToken
      ? createClient(SocialService, createServerTransport(accessToken))
      : createClient(SocialService, createServerTransport());
    const res = await client.listComments({ feedItemId, pageSize: 20, cursor });
    return {
      comments: res.comments.map(mapComment),
      nextCursor: res.nextCursor,
    };
  } catch (error: any) {
    console.error("[listCommentsAction]", error?.message);
    return { comments: [], nextCursor: "" };
  }
}

export async function addCommentAction(
  feedItemId: string,
  content: string,
  parentId?: string,
): Promise<{ comment: CommentVM | null }> {
  try {
    const client = await getSocialClient();
    const res = await client.addComment({ feedItemId, content, parentId });
    return { comment: res.comment ? mapComment(res.comment as any) : null };
  } catch (error: any) {
    console.error("[addCommentAction]", error?.message);
    return { comment: null };
  }
}

export async function deleteCommentAction(commentId: string): Promise<{ success: boolean }> {
  try {
    const client = await getSocialClient();
    const res = await client.deleteComment({ commentId });
    return { success: res.success };
  } catch (error: any) {
    console.error("[deleteCommentAction]", error?.message);
    return { success: false };
  }
}

export async function fetchMoreFeedAction(
  cursor: string,
  feedMode: "all" | "following" = "all",
): Promise<ActivityFeedVM> {
  try {
    const client = await getSocialClient();
    const res = await client.getActivityFeed({ pageSize: 20, cursor, feedMode });
    return {
      items: res.items.map(mapFeedItem),
      nextCursor: res.nextCursor,
    };
  } catch (error: any) {
    console.error("[fetchMoreFeedAction]", error?.message);
    return { items: [], nextCursor: "" };
  }
}

export async function searchPostsAction(query: string, cursor = ""): Promise<ActivityFeedVM> {
  const term = query.trim();
  if (!term) {
    return { items: [], nextCursor: "" };
  }
  try {
    const client = await getSocialClient();
    const res = await client.searchPosts({ query: term, cursor, pageSize: 20 });
    return { items: res.items.map(mapFeedItem), nextCursor: res.nextCursor };
  } catch (error) {
    console.error("[searchPostsAction]", error);
    throw new Error("Unable to search posts. Please try again.", { cause: error });
  }
}

export async function fetchMoreProfileFeedAction(
  userId: string,
  cursor: string,
): Promise<ActivityFeedVM> {
  try {
    const accessToken = await getAccessToken();
    if (!process.env.FITAI_RPC_URL) return { items: [], nextCursor: "" };
    const client = accessToken
      ? createClient(SocialService, createServerTransport(accessToken))
      : createClient(SocialService, createServerTransport());
    const res = await client.getUserProfileFeed({ userId, pageSize: 20, cursor });
    return {
      items: res.items.map(mapFeedItem),
      nextCursor: res.nextCursor,
    };
  } catch (error: any) {
    console.error("[fetchMoreProfileFeedAction]", error?.message);
    return { items: [], nextCursor: "" };
  }
}

/** Signs a post photo upload; shares the sponsored cover RPC (social/<userId>/). */
export async function createPostImageUploadAction(input: {
  fileName: string;
  contentType: string;
}): Promise<{ success: boolean; uploadUrl?: string; publicUrl?: string; message?: string }> {
  try {
    const client = await getSocialClient();
    const res = await client.createSponsoredImageUpload({
      fileName: input.fileName,
      contentType: input.contentType,
    });
    if (!res.uploadUrl || !res.publicUrl) {
      return { success: false, message: "Upload URL was not returned by server." };
    }
    return { success: true, uploadUrl: res.uploadUrl, publicUrl: res.publicUrl };
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : "Could not start the upload.";
    console.error("[createPostImageUploadAction]", message);
    return { success: false, message };
  }
}

export async function createPostAction(input: {
  caption: string;
  mediaUrls?: string[];
  visibility?: string;
}): Promise<{ success: boolean; item?: FeedItemVM; message?: string }> {
  try {
    const client = await getSocialClient();
    const res = await client.createPost({
      caption: input.caption.trim(),
      mediaUrls: input.mediaUrls ?? [],
      visibility: input.visibility || "PUBLIC",
    });

    if (!res.item) {
      return { success: false, message: "No feed item returned from server" };
    }

    revalidatePath("/community");

    return {
      success: true,
      item: mapFeedItem(res.item),
    };
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : "Failed to create post";
    console.error("[createPostAction]", message);
    return {
      success: false,
      message,
    };
  }
}

export async function getThreadBootstrapAction(postId: string): Promise<{
  post: FeedItemVM | null;
  currentUserId?: string;
  currentUserName?: string;
  currentUserAvatar?: string;
}> {
  const session = await getAuthenticatedSession();
  const [post, profileData] = await Promise.all([
    getFeedItemById(postId).catch(() => null),
    session.accessToken ? getProfileData().catch(() => null) : Promise.resolve(null),
  ]);

  return {
    post,
    currentUserId: session.userId,
    currentUserName: profileData?.user?.name || session.userName,
    currentUserAvatar: profileData?.user?.avatarUrl,
  };
}
