import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, fireEvent, screen } from "@testing-library/react";
import { useParams, useRouter } from "next/navigation";
import { describe, expect, it, vi } from "vitest";

import {
  cacheFeedItem,
  invalidateCachedThread,
  socialQueryKeys,
} from "@/features/social/lib/post-cache";
import type { CommentVM, FeedItemVM } from "@/features/social/model/social.types";
import * as socialActions from "@/features/social/server/social-actions";
import { FeedCard } from "@/features/social/ui/feed-card";
import { ThreadDetailShell } from "@/features/social/ui/thread-detail-shell";
import { ThreadView } from "@/features/social/ui/thread-view";

import { renderWithIntl } from "../support/intl";

vi.mock<typeof import("next/navigation")>(import("next/navigation"), () => ({
  useParams: vi.fn(),
  useRouter: vi.fn(),
  usePathname: vi.fn(),
}));

vi.mock<typeof import("next/link")>(import("next/link"), () => ({
  default: ({ children, href, ...props }: React.ComponentPropsWithRef<"a">) => (
    <a href={href as string} {...props}>
      {children}
    </a>
  ),
}));

vi.mock("@/shared/lib/haptic-feedback", () => ({
  hapticFeedback: {
    repSuccess: vi.fn(),
  },
}));

const mockPost: FeedItemVM = {
  id: "post-101",
  userId: "author-1",
  authorName: "microsoftsecurity",
  authorAvatarUrl: "",
  itemType: "POST",
  caption: "Spicing things up with multi-factor authentication.",
  mediaUrls: [],
  reactionCount: 41,
  commentCount: 8,
  userReaction: "",
  createdAt: new Date().toISOString(),
};

const mockComments: CommentVM[] = [
  {
    id: "comm-1",
    userId: "user-2",
    authorName: "arhitekta haosa",
    authorAvatarUrl: "",
    feedItemId: "post-101",
    content: "Me asking my partner if they locked the front door.",
    createdAt: new Date(Date.now() - 3600000).toISOString(),
  },
  {
    id: "comm-2",
    userId: "author-1",
    authorName: "microsoftsecurity",
    authorAvatarUrl: "",
    feedItemId: "post-101",
    parentId: "comm-1",
    content: "Love is blind but security isn't",
    createdAt: new Date().toISOString(),
  },
];

describe("Thread Comments Flow (Threads-style)", () => {
  it.each([0, 100])("shows the post without invented views for %i reactions", (reactionCount) => {
    const client = new QueryClient();
    const post = { ...mockPost, id: `detail-${reactionCount}`, reactionCount };
    vi.mocked(useParams).mockReturnValue({ postId: post.id });
    client.setQueryData(socialQueryKeys.threadBootstrap(post.id), { post });
    client.setQueryData(socialQueryKeys.comments(post.id), { comments: [], nextCursor: "" });
    renderWithIntl(
      <QueryClientProvider client={client}>
        <ThreadDetailShell />
      </QueryClientProvider>,
    );

    expect(screen.getByRole("heading", { name: "Post" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Back" })).toBeInTheDocument();
    expect(screen.queryByText(/\d[\d.,]*k? views/i)).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /options/i })).not.toBeInTheDocument();
  });

  it.each([
    ["user-2", "Comment options"],
    ["author-1", "Reply options"],
  ])("only offers a working delete menu to %s", (currentUserId, label) => {
    renderWithIntl(
      <ThreadView post={mockPost} initialComments={mockComments} currentUserId={currentUserId} />,
    );
    expect(screen.getAllByRole("button", { name: /options/i })).toHaveLength(1);
    fireEvent.click(screen.getByRole("button", { name: label }));
    expect(screen.getByRole("button", { name: "Delete" })).toBeInTheDocument();
  });

  it("links to the same Solo invite from the feed and the post thread", () => {
    vi.mocked(useRouter).mockReturnValue({ push: vi.fn() } as any);
    const post = {
      ...mockPost,
      caption: "Who’s up for a workout?\n\n/challenge/invite/ABCDEFGH",
    };
    renderWithIntl(
      <>
        <FeedCard item={post} />
        <ThreadView post={post} initialComments={[]} />
      </>,
    );

    const links = screen.getAllByRole("link", { name: "Join Solo Challenge" });
    expect(links).toHaveLength(2);
    for (const link of links) expect(link).toHaveAttribute("href", "/challenge/invite/ABCDEFGH");
  });

  it("FeedCard comment button navigates to /community/posts/[postId]", () => {
    const pushMock = vi.fn();
    vi.mocked(useRouter).mockReturnValue({ push: pushMock } as any);

    renderWithIntl(<FeedCard item={mockPost} currentUserId="author-1" />);

    expect(screen.queryByRole("button", { name: "More options" })).not.toBeInTheDocument();
    const commentButton = screen.getByRole("button", { name: /comments/i });
    fireEvent.click(commentButton);

    expect(pushMock).toHaveBeenCalledWith("/community/posts/post-101");
  });

  it("renders post card and nested threaded replies with Author badge", () => {
    renderWithIntl(
      <ThreadView
        post={mockPost}
        initialComments={mockComments}
        currentUserId="user-viewer"
        currentUserName="Viewer"
      />,
    );

    expect(
      screen.getByText("Spicing things up with multi-factor authentication."),
    ).toBeInTheDocument();
    expect(screen.getByText("arhitekta haosa")).toBeInTheDocument();
    expect(
      screen.getByText("Me asking my partner if they locked the front door."),
    ).toBeInTheDocument();

    // Check nested child reply
    expect(screen.getByText("Love is blind but security isn't")).toBeInTheDocument();
    // Author badge rendered for post author
    expect(screen.getByText("· Author")).toBeInTheDocument();
    // Verified blue badge is removed
    expect(screen.queryByLabelText("Verified")).not.toBeInTheDocument();
  });

  it("renders user's own avatar in chat box and active focus border on capsule", () => {
    const customAvatar = "https://images.unsplash.com/photo-my-avatar";
    renderWithIntl(
      <ThreadView
        post={mockPost}
        initialComments={mockComments}
        currentUserId="user-viewer"
        currentUserAvatar={customAvatar}
        currentUserName="Viewer"
      />,
    );

    const avatarImages = screen.getAllByAltText("You");
    expect(avatarImages[0]).toBeInTheDocument();

    const desktopInput = screen.getByPlaceholderText(/reply to microsoftsecurity/i);
    const capsule = desktopInput.parentElement;
    expect(capsule).toHaveClass("focus-within:border-neutral-900");
  });

  it("pre-fills @authorName in FB style when clicking reply on a comment", () => {
    renderWithIntl(
      <ThreadView
        post={mockPost}
        initialComments={mockComments}
        currentUserId="user-viewer"
        currentUserName="Viewer"
      />,
    );

    const replyButtons = screen.getAllByRole("button", { name: /reply to comment/i });
    fireEvent.click(replyButtons[0]);

    // Check desktop input value contains @arhitekta haosa
    const desktopInput = screen.getByPlaceholderText(/reply to @arhitekta haosa/i);
    expect(desktopInput).toHaveValue("@arhitekta haosa ");

    // Check reply context banner is displayed
    expect(screen.getAllByText(/replying to/i).length).toBeGreaterThan(0);
  });

  it("submits comment with parentId when replying", async () => {
    const addCommentSpy = vi.spyOn(socialActions, "addCommentAction").mockResolvedValueOnce({
      comment: {
        id: "comm-3",
        userId: "user-viewer",
        authorName: "Viewer",
        authorAvatarUrl: "",
        feedItemId: "post-101",
        parentId: "comm-1",
        content: "@arhitekta haosa Exactly my point!",
        createdAt: new Date().toISOString(),
      },
    });

    renderWithIntl(
      <ThreadView
        post={mockPost}
        initialComments={mockComments}
        currentUserId="user-viewer"
        currentUserName="Viewer"
      />,
    );

    const replyButtons = screen.getAllByRole("button", { name: /reply to comment/i });
    fireEvent.click(replyButtons[0]);

    const desktopInput = screen.getByPlaceholderText(/reply to @arhitekta haosa/i);
    fireEvent.change(desktopInput, {
      target: { value: "@arhitekta haosa Exactly my point!" },
    });

    const submitButton = screen.getAllByRole("button", { name: /send reply/i })[0];
    await act(async () => {
      fireEvent.click(submitButton);
    });

    expect(addCommentSpy).toHaveBeenCalledWith(
      "post-101",
      "@arhitekta haosa Exactly my point!",
      "comm-1",
    );
  });

  it("renders nested replies to replies (depth >= 2) and displays newly added reply-of-reply", async () => {
    const nestedInitial: CommentVM[] = [
      ...mockComments,
      {
        id: "comm-nested-1",
        userId: "user-2",
        authorName: "arhitekta haosa",
        authorAvatarUrl: "",
        feedItemId: "post-101",
        parentId: "comm-2",
        content: "@microsoftsecurity Reply to a reply!",
        createdAt: new Date(Date.now() + 1000).toISOString(),
      },
    ];

    vi.spyOn(socialActions, "addCommentAction").mockResolvedValueOnce({
      comment: {
        id: "comm-nested-2",
        userId: "user-viewer",
        authorName: "Viewer",
        authorAvatarUrl: "",
        feedItemId: "post-101",
        parentId: "comm-nested-1",
        content: "@arhitekta haosa Depth 3 reply!",
        createdAt: new Date(Date.now() + 2000).toISOString(),
      },
    });

    renderWithIntl(
      <ThreadView
        post={mockPost}
        initialComments={nestedInitial}
        currentUserId="user-viewer"
        currentUserName="Viewer"
      />,
    );

    expect(screen.getByText("@microsoftsecurity Reply to a reply!")).toBeInTheDocument();

    const replyButtons = screen.getAllByRole("button", { name: /reply to comment/i });
    expect(screen.queryByRole("button", { name: /like reply/i })).toBeNull();
    fireEvent.click(replyButtons[2]);

    const desktopInput = screen.getByPlaceholderText(/reply to @arhitekta haosa/i);
    fireEvent.change(desktopInput, {
      target: { value: "@arhitekta haosa Depth 3 reply!" },
    });

    const submitButton = screen.getAllByRole("button", { name: /send reply/i })[0];
    await act(async () => {
      fireEvent.click(submitButton);
    });

    expect(screen.getByText("@arhitekta haosa Depth 3 reply!")).toBeInTheDocument();
  });

  it("syncs FeedCard reactionCount and commentCount from post-cache when updated", () => {
    const pushMock = vi.fn();
    vi.mocked(useRouter).mockReturnValue({ push: pushMock } as any);
    invalidateCachedThread(mockPost.id);

    renderWithIntl(<FeedCard item={mockPost} currentUserId="author-1" />);

    expect(screen.getByText("41")).toBeInTheDocument();
    expect(screen.getByText("8")).toBeInTheDocument();

    act(() => {
      cacheFeedItem({
        ...mockPost,
        reactionCount: 42,
        commentCount: 9,
      });
    });

    expect(screen.getByText("42")).toBeInTheDocument();
    expect(screen.getByText("9")).toBeInTheDocument();

    invalidateCachedThread(mockPost.id);
  });
});
