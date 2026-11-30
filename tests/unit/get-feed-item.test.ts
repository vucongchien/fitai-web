import { Code, ConnectError } from "@connectrpc/connect";
import type { Transport } from "@connectrpc/connect";
import { beforeEach, describe, expect, it, vi } from "vitest";

const getFeedItem = vi.fn();
const getActivityFeed = vi.fn();

vi.mock("server-only", () => ({}));
vi.mock<typeof import("@connectrpc/connect")>(import("@connectrpc/connect"), async (orig) => ({
  ...(await orig()),
  createClient: () => ({ getFeedItem, getActivityFeed, getUserProfileFeed: vi.fn() }) as never,
}));
vi.mock<typeof import("@/shared/api/server/transport")>(
  import("@/shared/api/server/transport"),
  () => ({
    createServerTransport: vi.fn<() => Transport>(() => ({}) as Transport),
  }),
);
vi.mock("@/shared/auth/session", () => ({
  getAccessToken: () => Promise.resolve("token"),
  getAuthenticatedUserId: () => Promise.resolve("me"),
}));

const { getFeedItemById } = await import("@/features/social/server/get-feed-item");

describe("getFeedItemById", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.stubEnv("FITAI_RPC_URL", "http://rpc");
  });

  it("reads the post by id, however old it is", async () => {
    getFeedItem.mockResolvedValue({
      item: {
        id: "old-post",
        userId: "u-1",
        authorName: "Old Author",
        authorAvatarUrl: "",
        caption: "From last year",
        reactionCount: 3,
        commentCount: 0,
        userReaction: "",
        createdAt: { seconds: 1700000000n, nanos: 0 },
      },
    });
    const post = await getFeedItemById("old-post");
    expect(getFeedItem).toHaveBeenCalledWith({ feedItemId: "old-post" });
    expect(getActivityFeed).not.toHaveBeenCalled();
    expect(post).toMatchObject({
      id: "old-post",
      authorName: "Old Author",
      caption: "From last year",
    });
  });

  it("returns null for a missing or hidden post", async () => {
    getFeedItem.mockRejectedValue(new ConnectError("post not found", Code.NotFound));
    expect(await getFeedItemById("gone")).toBeNull();
  });
});
