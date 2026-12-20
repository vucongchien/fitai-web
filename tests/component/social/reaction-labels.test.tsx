import { fireEvent, screen } from "@testing-library/react";
import { expect, it, vi } from "vitest";

import { reactTargetAction } from "@/features/social/server/social-actions";
import { ReactionBar } from "@/features/social/ui/reaction-bar";

import { renderWithIntl } from "../../support/intl";

vi.mock("@/features/social/server/social-actions", () => ({ reactTargetAction: vi.fn() }));
vi.mock("@/shared/lib/haptic-feedback", () => ({ hapticFeedback: { repSuccess: vi.fn() } }));

it("keeps the displayed counts in button names when a reaction is confirmed", async () => {
  const onCommentClick = vi.fn();
  vi.mocked(reactTargetAction).mockResolvedValueOnce({
    success: true,
    currentReaction: "LIKE",
    reactionCount: 1200,
  });
  renderWithIntl(
    <ReactionBar
      feedItemId="post"
      initialCount={0}
      initialReaction=""
      commentCount={6}
      onCommentClick={onCommentClick}
    />,
  );
  fireEvent.click(screen.getByRole("button", { name: "Like" }));
  expect(await screen.findByRole("button", { name: "Unlike 1,2K" })).toBeEnabled();
  fireEvent.click(screen.getByRole("button", { name: "Comments 6" }));
  expect(onCommentClick).toHaveBeenCalledOnce();
});
