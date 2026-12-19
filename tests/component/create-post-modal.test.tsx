import { fireEvent, screen, waitFor } from "@testing-library/react";
import { expect, it, vi } from "vitest";

import { createPostAction } from "@/features/social/server/social-actions";
import { CreatePostModal } from "@/features/social/ui/create-post-modal";

import { renderWithIntl } from "../support/intl";

vi.mock("@/features/social/server/social-actions", () => ({
  createImageUploadAction: vi.fn(),
  createPostAction: vi.fn(),
}));

it.each(["PUBLIC", "FOLLOWERS_ONLY", "PRIVATE"])("publishes a post as %s", async (visibility) => {
  vi.mocked(createPostAction).mockResolvedValue({ message: "stop here", success: false });
  renderWithIntl(
    <CreatePostModal initialCaption="Leg day" isOpen onClose={vi.fn()} onPostCreated={vi.fn()} />,
  );
  fireEvent.change(screen.getByLabelText("Audience"), { target: { value: visibility } });
  fireEvent.click(screen.getByRole("button", { name: /^post$|publish/i }));
  await waitFor(() =>
    expect(createPostAction).toHaveBeenCalledWith({
      caption: "Leg day",
      mediaUrls: [],
      visibility,
    }),
  );
});
