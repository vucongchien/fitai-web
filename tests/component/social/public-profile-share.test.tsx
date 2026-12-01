import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { NextIntlClientProvider } from "next-intl";
import { afterEach, describe, expect, it, vi } from "vitest";

import enCommon from "../../../messages/en/common.json";
import enSocial from "../../../messages/en/social.json";

import type { PublicProfileVM } from "@/features/social/model/social.types";
import { PublicProfileView } from "@/features/social/ui/public-profile-view";
import { toast } from "@/shared/ui/toast";

const EN_MESSAGES = { common: enCommon, social: enSocial };

function renderProfileView() {
  return render(
    <NextIntlClientProvider locale="en" messages={EN_MESSAGES}>
      <PublicProfileView profile={sampleProfile} currentUserId="user-123" />
    </NextIntlClientProvider>,
  );
}

vi.mock("@/shared/ui/toast", () => ({
  toast: {
    success: vi.fn(),
    error: vi.fn(),
  },
}));

vi.mock("@/features/social/ui/feed-list", () => ({
  FeedList: () => <div data-testid="feed-list" />,
}));

vi.mock("@/features/social/ui/follow-button", () => ({
  FollowButton: () => <button type="button">Follow</button>,
}));

const sampleProfile: PublicProfileVM = {
  userId: "user-123",
  authorName: "Alex Rivera",
  authorAvatarUrl: "",
  summary: {
    userId: "user-123",
    followerCount: 12,
    followingCount: 5,
    postCount: 3,
    isFollowing: false,
    fullName: "Alex Rivera",
    avatarUrl: "",
    role: "ATHLETE",
  },
  feedItems: [],
  feedNextCursor: "",
};

describe("PublicProfileView share profile", () => {
  const originalShare = navigator.share;
  const originalClipboard = navigator.clipboard;

  afterEach(() => {
    vi.clearAllMocks();
    Object.defineProperty(navigator, "share", {
      value: originalShare,
      configurable: true,
      writable: true,
    });
    Object.defineProperty(navigator, "clipboard", {
      value: originalClipboard,
      configurable: true,
      writable: true,
    });
  });

  it("shares the public profile URL via Web Share API even when viewing /profile", async () => {
    window.history.replaceState({}, "", "/profile");
    const shareMock = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, "share", {
      value: shareMock,
      configurable: true,
      writable: true,
    });

    renderProfileView();
    fireEvent.click(screen.getByRole("button", { name: /share profile/i }));

    await waitFor(() =>
      expect(shareMock).toHaveBeenCalledWith({
        title: "Alex Rivera",
        url: `${window.location.origin}/community/users/user-123`,
      }),
    );
  });

  it("falls back to copying the public profile URL when Web Share API is unavailable", async () => {
    window.history.replaceState({}, "", "/profile");
    const writeTextMock = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, "share", {
      value: undefined,
      configurable: true,
      writable: true,
    });
    Object.defineProperty(navigator, "clipboard", {
      value: { writeText: writeTextMock },
      configurable: true,
      writable: true,
    });

    renderProfileView();
    fireEvent.click(screen.getByRole("button", { name: /share profile/i }));

    await waitFor(() =>
      expect(writeTextMock).toHaveBeenCalledWith(
        `${window.location.origin}/community/users/user-123`,
      ),
    );
    expect(toast.success).toHaveBeenCalledWith("Profile link copied to clipboard");
  });

  it("does not copy to clipboard when the user cancels Web Share", async () => {
    const abortError = new DOMException("Share canceled", "AbortError");
    const shareMock = vi.fn().mockRejectedValue(abortError);
    const writeTextMock = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, "share", {
      value: shareMock,
      configurable: true,
      writable: true,
    });
    Object.defineProperty(navigator, "clipboard", {
      value: { writeText: writeTextMock },
      configurable: true,
      writable: true,
    });

    renderProfileView();
    fireEvent.click(screen.getByRole("button", { name: /share profile/i }));

    await waitFor(() => expect(shareMock).toHaveBeenCalled());
    expect(writeTextMock).not.toHaveBeenCalled();
  });
});
