import { fireEvent, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { fetchMoreFeedAction } from "@/features/social/server/social-actions";
import { CommunityView } from "@/features/social/ui/community-view";

import { renderWithIntl } from "../../support/intl";

const { replace, useSearchParams } = vi.hoisted(() => ({
  replace: vi.fn(),
  useSearchParams: vi.fn(),
}));
vi.mock("next/navigation", () => ({ useRouter: () => ({ replace }), useSearchParams }));
vi.mock("@/features/social/server/social-actions", () => ({ fetchMoreFeedAction: vi.fn() }));
vi.mock("@/features/social/ui/feed-list", () => ({
  FeedList: ({ feedMode }: { feedMode: string }) => <p>Feed mode: {feedMode}</p>,
}));
vi.mock("@/features/social/ui/post-search", () => ({
  PostSearch: ({ onClose }: { onClose: () => void }) => (
    <button type="button" onClick={onClose}>
      Close search
    </button>
  ),
}));

const feed = { items: [], nextCursor: "" };

describe("Community header", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    useSearchParams.mockReturnValue(new URLSearchParams());
  });

  it("shows the heading, search link and active feed filter", () => {
    renderWithIntl(<CommunityView data={feed} />);

    expect(screen.getByRole("heading", { name: "Community", level: 1 })).toBeDefined();
    expect(screen.getByRole("link", { name: "Search posts" }).getAttribute("href")).toBe(
      "/community?search=posts",
    );
    expect(screen.getByRole("button", { name: "For You", pressed: true })).toBeDefined();
    expect(screen.getByText("Feed mode: all")).toBeDefined();
  });

  it("changes the active filter and reuses the loaded Following feed", async () => {
    vi.mocked(fetchMoreFeedAction).mockResolvedValue(feed);
    renderWithIntl(<CommunityView data={feed} />);

    fireEvent.click(screen.getByRole("button", { name: "Following" }));
    expect(screen.getByRole("button", { name: "Following", pressed: true })).toBeDefined();
    expect(await screen.findByText("Feed mode: following")).toBeDefined();
    expect(fetchMoreFeedAction).toHaveBeenCalledWith("", "following");

    fireEvent.click(screen.getByRole("button", { name: "For You" }));
    expect(screen.getByText("Feed mode: all")).toBeDefined();
    fireEvent.click(screen.getByRole("button", { name: "Following" }));
    expect(screen.getByText("Feed mode: following")).toBeDefined();
    expect(fetchMoreFeedAction).toHaveBeenCalledTimes(1);
  });

  it("keeps the heading visible in search mode and returns to the feed on close", () => {
    useSearchParams.mockReturnValue(new URLSearchParams("search=posts"));
    renderWithIntl(<CommunityView data={feed} />);

    expect(screen.getByRole("heading", { name: "Community" })).toBeDefined();
    expect(screen.queryByRole("link", { name: "Search posts" })).toBeNull();
    expect(screen.queryByRole("group", { name: "Community feed filter" })).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Close search" }));
    expect(replace).toHaveBeenCalledWith("/community", { scroll: false });
  });
});
