import { createClient, Code, ConnectError } from "@connectrpc/connect";
import { createConnectTransport } from "@connectrpc/connect-web";
import { expect, it } from "vitest";

import { AuthService } from "../../src/shared/api/gen/contracts/generic/auth/v1/service/auth_service_pb";
import { ReactionType } from "../../src/shared/api/gen/contracts/supporting/social/v1/message/social_messages_pb";
import { SocialService } from "../../src/shared/api/gen/contracts/supporting/social/v1/service/social_service_pb";
import { registerLocal } from "./verified-account";

const origin = process.env.FITAI_LOCAL_RPC_URL ?? "http://127.0.0.1:18000";
if (new URL(origin).hostname !== "127.0.0.1" || new URL(origin).port !== "18000")
  throw new Error("Local integration requires the isolated gateway at 127.0.0.1:18000.");
const transport = (token?: string) =>
  createConnectTransport({
    baseUrl: origin,
    interceptors: token
      ? [
          (next) => (request) => {
            request.header.set("authorization", `Bearer ${token}`);
            return next(request);
          },
        ]
      : [],
  });

async function account() {
  const auth = createClient(AuthService, transport());
  const identifier = `mobile-social-${crypto.randomUUID()}@example.invalid`;
  const password = `${crypto.randomUUID()}-Local!`;
  await registerLocal(auth, identifier, password, "Local mobile social test");
  const login = await auth.login({ identifier, password });
  return {
    userId: login.userId,
    client: createClient(SocialService, transport(login.accessToken)),
  };
}

async function eventually(check: () => Promise<void>) {
  await expect
    .poll(
      async () => {
        try {
          await check();
          return true;
        } catch {
          return false;
        }
      },
      { timeout: 12_000, interval: 400 },
    )
    .toBe(true);
}

it("persists social posts, scoped visibility, follows, comments and reactions through the local public gateway", async () => {
  const a = await account();
  const b = await account();
  const caption = `Mobile local integration ${crypto.randomUUID()}`;
  const post = (await a.client.createPost({ caption, visibility: "PUBLIC" })).item!;
  expect(post.userId).toBe(a.userId);
  expect((await b.client.getFeedItem({ feedItemId: post.id })).item?.caption).toBe(caption);
  await expect(b.client.deleteFeedItem({ feedItemId: post.id })).rejects.toSatisfy(
    (error: unknown) =>
      [Code.PermissionDenied, Code.NotFound].includes(ConnectError.from(error).code),
  );
  expect((await b.client.followUser({ followingId: a.userId })).success).toBe(true);
  await eventually(async () =>
    expect((await b.client.getSocialSummary({ userId: a.userId })).isFollowing).toBe(true),
  );
  await eventually(async () =>
    expect(
      (await b.client.getFollowing({})).following.some((user) => user.userId === a.userId),
    ).toBe(true),
  );
  const followersOnly = (
    await a.client.createPost({ caption: "Local followers only", visibility: "FOLLOWERS_ONLY" })
  ).item!;
  expect((await b.client.getFeedItem({ feedItemId: followersOnly.id })).item?.id).toBe(
    followersOnly.id,
  );
  const privatePost = (
    await a.client.createPost({ caption: "Local private", visibility: "PRIVATE" })
  ).item!;
  await expect(b.client.getFeedItem({ feedItemId: privatePost.id })).rejects.toSatisfy(
    (error: unknown) =>
      [Code.PermissionDenied, Code.NotFound].includes(ConnectError.from(error).code),
  );
  for (const attempt of [
    () => b.client.listComments({ feedItemId: privatePost.id }),
    () => b.client.listReactions({ feedItemId: privatePost.id }),
    () => b.client.addComment({ feedItemId: privatePost.id, content: "Must not persist" }),
    () => b.client.reactTarget({ feedItemId: privatePost.id, reactionType: ReactionType.LIKE }),
  ])
    await expect(attempt()).rejects.toSatisfy(
      (error: unknown) => ConnectError.from(error).code === Code.NotFound,
    );
  const visibleProfile = await b.client.getUserProfileFeed({ userId: a.userId });
  expect(visibleProfile.items.map((item) => item.id)).not.toContain(privatePost.id);
  expect(visibleProfile.items.map((item) => item.id)).toContain(followersOnly.id);
  const followingFeed = await b.client.getActivityFeed({ feedMode: "following" });
  expect(followingFeed.items.map((item) => item.id)).not.toContain(privatePost.id);
  expect(followingFeed.items.map((item) => item.id)).toContain(followersOnly.id);
  const first = await a.client.getUserProfileFeed({ userId: a.userId, pageSize: 1 });
  expect(first.nextCursor).toBeTruthy();
  const second = await a.client.getUserProfileFeed({
    userId: a.userId,
    pageSize: 1,
    cursor: first.nextCursor,
  });
  expect(second.items[0].id).not.toBe(first.items[0].id);
  const comment = (await b.client.addComment({ feedItemId: post.id, content: "Local comment" }))
    .comment!;
  const reply = (
    await a.client.addComment({ feedItemId: post.id, content: "Local reply", parentId: comment.id })
  ).comment!;
  expect(
    (await b.client.listComments({ feedItemId: post.id })).comments.some(
      (value) => value.id === reply.id && value.parentId === comment.id,
    ),
  ).toBe(true);
  expect(
    (await b.client.reactTarget({ feedItemId: post.id, reactionType: ReactionType.LIKE })).success,
  ).toBe(true);
  await eventually(async () =>
    expect((await b.client.getFeedItem({ feedItemId: post.id })).item?.userReaction).toBe("LIKE"),
  );
  expect(
    (await b.client.reactTarget({ feedItemId: post.id, reactionType: ReactionType.LIKE })).success,
  ).toBe(true);
  await eventually(async () =>
    expect((await b.client.getFeedItem({ feedItemId: post.id })).item?.userReaction).toBe(""),
  );
  expect(
    (await b.client.searchPosts({ query: caption })).items.some((value) => value.id === post.id),
  ).toBe(true);
  expect((await a.client.deleteComment({ commentId: reply.id })).success).toBe(true);
  expect((await b.client.deleteComment({ commentId: comment.id })).success).toBe(true);
  expect((await b.client.unfollowUser({ followingId: a.userId })).success).toBe(true);
  await eventually(async () =>
    expect((await b.client.getSocialSummary({ userId: a.userId })).isFollowing).toBe(false),
  );
  await expect(b.client.getFeedItem({ feedItemId: followersOnly.id })).rejects.toSatisfy(
    (error: unknown) =>
      [Code.PermissionDenied, Code.NotFound].includes(ConnectError.from(error).code),
  );
  const strangerProfile = await b.client.getUserProfileFeed({ userId: a.userId });
  expect(strangerProfile.items.map((item) => item.id)).toEqual([post.id]);
  for (const value of [post, followersOnly, privatePost])
    expect((await a.client.deleteFeedItem({ feedItemId: value.id })).success).toBe(true);
  await expect(a.client.getFeedItem({ feedItemId: post.id })).rejects.toSatisfy(
    (error: unknown) => ConnectError.from(error).code === Code.NotFound,
  );
});
