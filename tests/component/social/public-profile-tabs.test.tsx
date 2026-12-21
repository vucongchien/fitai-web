import { fireEvent, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import type { PublicProfileVM } from "@/features/social/model/social.types";
import { PublicProfileView } from "@/features/social/ui/public-profile-view";

import { renderWithIntl } from "../../support/intl";

vi.mock("@/features/social/server/social-actions", () => ({
  fetchMoreFeedAction: vi.fn(),
  fetchMoreProfileFeedAction: vi.fn(),
}));

vi.mock("@/features/social/ui/create-post-modal", () => ({
  CreatePostModal: () => null,
}));

vi.mock("@/features/social/ui/feed-card", () => ({
  FeedCard: ({ item }: { item: { caption: string } }) => <article>{item.caption}</article>,
}));

vi.mock("@/features/social/ui/follow-button", () => ({
  FollowButton: () => <button type="button">Follow</button>,
}));

const profile: PublicProfileVM = {
  userId: "user-123",
  authorName: "Alex Rivera",
  authorAvatarUrl: "",
  summary: {
    userId: "user-123",
    followerCount: 12,
    followingCount: 5,
    postCount: 1,
    isFollowing: false,
    fullName: "Alex Rivera",
    avatarUrl: "",
    role: "ATHLETE",
  },
  feedItems: [
    {
      id: "post-1",
      userId: "user-123",
      authorName: "Alex Rivera",
      authorAvatarUrl: "",
      itemType: "POST",
      caption: "Leg day done",
      mediaUrls: [],
      reactionCount: 0,
      commentCount: 0,
      userReaction: "",
      createdAt: "2026-12-01T00:00:00.000Z",
    },
  ],
  feedNextCursor: "",
};

describe("PublicProfileView tabs and header", () => {
  it("offers only tabs backed by real data", () => {
    renderWithIntl(<PublicProfileView profile={profile} currentUserId="viewer-1" />);

    expect(screen.getAllByRole("tab").map((tab) => tab.textContent)).toEqual(["Overview", "Posts"]);
  });

  it("shows posts every time the Posts tab is opened", () => {
    renderWithIntl(<PublicProfileView profile={profile} currentUserId="viewer-1" />);

    fireEvent.click(screen.getByRole("tab", { name: "Posts" }));
    expect(screen.getByText("Leg day done")).toBeTruthy();

    fireEvent.click(screen.getByRole("tab", { name: "Overview" }));
    expect(screen.queryByText("Leg day done")).toBeNull();

    fireEvent.click(screen.getByRole("tab", { name: "Posts" }));
    expect(screen.getByText("Leg day done")).toBeTruthy();
  });

  it("does not show a made-up handle or buttons without an action", () => {
    renderWithIntl(<PublicProfileView profile={profile} currentUserId="viewer-1" />);

    expect(screen.queryByText("@alexrivera")).toBeNull();
    expect(screen.queryByRole("button", { name: "Instagram profile" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Notifications" })).toBeNull();
    expect(screen.queryByRole("button", { name: "More options" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Message" })).toBeNull();
  });
});
