import { create } from "@bufbuild/protobuf";
import { describe, expect, it, vi } from "vitest";

import type { MobileClients } from "../../apps/mobile/src/api/clients";
import {
  httpsUrl,
  nextCursor,
  postDate,
  postInput,
  uniqueItems,
} from "../../apps/mobile/src/social/model";
import {
  commentsQuery,
  feedQuery,
  postQuery,
  profileFeedQuery,
  socialProfileQuery,
} from "../../apps/mobile/src/social/queries";
import { FeedItemSchema } from "../../src/shared/api/gen/contracts/supporting/social/v1/message/social_messages_pb";

describe("mobile social inputs", () => {
  it("keeps explicit privacy and trims media entries", () => {
    expect(
      postInput("  Training update  ", "FOLLOWERS_ONLY", "\nhttps://example.com/image.jpg\n"),
    ).toEqual({
      caption: "Training update",
      visibility: "FOLLOWERS_ONLY",
      mediaUrls: ["https://example.com/image.jpg"],
    });
    expect(postInput("", "PRIVATE", "https://example.com/image.jpg").caption).toBe("");
  });
  it.each(["", " "])("rejects empty text without media", (text) =>
    expect(() => postInput(text, "PUBLIC", "")).toThrow("Write something"),
  );
  it("rejects unsupported privacy instead of falling back to public", () =>
    expect(() => postInput("private note", "private", "")).toThrow("who can see"));
  it.each([
    "http://example.com/image.jpg",
    "javascript:alert(1)",
    "file:///secret",
    "data:image/png;base64,AA",
    "https://user:pass@example.com/image.jpg",
    "//example.com/image.jpg",
  ])("rejects unsupported media %s", (url) => {
    expect(httpsUrl(url)).toBeUndefined();
    expect(() => postInput("hello", "PUBLIC", url)).toThrow("HTTPS");
  });
  it("deduplicates overlapping pages using the latest server copy", () => {
    const before = create(FeedItemSchema, { id: "one", caption: "before" });
    const after = create(FeedItemSchema, { id: "one", caption: "after" });
    expect(uniqueItems([before, after])).toEqual([after]);
    expect(before.caption).toBe("before");
  });
  it("stops on an empty or repeated cursor", () => {
    expect(nextCursor("next", [""])).toBe("next");
    expect(nextCursor("next", ["", "next"])).toBeUndefined();
    expect(nextCursor("", [""])).toBeUndefined();
  });
  it("does not invent a timestamp for undated posts", () =>
    expect(postDate(create(FeedItemSchema))).toBe("Date unavailable"));
});

describe("mobile social query boundaries", () => {
  const social = {
    getActivityFeed: vi.fn(),
    getFeedItem: vi.fn(),
    listComments: vi.fn(),
    getUserProfileFeed: vi.fn(),
    getSocialSummary: vi.fn(),
  };
  const clients = { social } as unknown as MobileClients;
  const signal = new AbortController().signal;
  it("isolates feed mode and account generation and forwards cancellation", async () => {
    const all = feedQuery(clients, "a:1", "all");
    expect(all.queryKey).not.toEqual(feedQuery(clients, "a:2", "all").queryKey);
    expect(all.queryKey).not.toEqual(feedQuery(clients, "a:1", "following").queryKey);
    const run = all.queryFn as (context: unknown) => Promise<unknown>;
    await run({ signal, pageParam: "cursor" });
    expect(social.getActivityFeed).toHaveBeenCalledWith(
      { pageSize: 20, cursor: "cursor", feedMode: "all" },
      { signal },
    );
  });
  it("keys detail, comments and profile feeds by target and generation", () => {
    expect(postQuery(clients, "a:1", "post").queryKey).toEqual(["a:1", "social", "post", "post"]);
    expect(postQuery(clients, "a:1", "").enabled).toBe(false);
    expect(commentsQuery(clients, "a:1", "post").queryKey).toEqual([
      "a:1",
      "social",
      "comments",
      "post",
    ]);
    expect(profileFeedQuery(clients, "a:1", "person").queryKey).toEqual([
      "a:1",
      "social",
      "profile-feed",
      "person",
    ]);
    expect(socialProfileQuery(clients, "a:1", "person").queryKey).toEqual([
      "a:1",
      "social",
      "profile",
      "person",
    ]);
  });
});
