import { fireEvent, screen, waitFor } from "@testing-library/react";
import { expect, it, vi } from "vitest";

import { createPostAction } from "@/features/social/server/social-actions";
import { CreatePostModal } from "@/features/social/ui/create-post-modal";

import { renderWithIntl } from "../support/intl";
import { chooseOption } from "../support/select-field";

vi.mock("@/features/social/server/social-actions", () => ({
  createImageUploadAction: vi.fn(),
  createPostAction: vi.fn(),
}));

it.each([
  ["PUBLIC", "Public"],
  ["FOLLOWERS_ONLY", "Followers only"],
  ["PRIVATE", "Only me"],
])("publishes a post as %s", async (visibility, label) => {
  vi.mocked(createPostAction).mockResolvedValue({ message: "stop here", success: false });
  renderWithIntl(
    <CreatePostModal initialCaption="Leg day" isOpen onClose={vi.fn()} onPostCreated={vi.fn()} />,
  );
  chooseOption("Audience", label);
  const trigger = screen.getByRole("button", { name: `Audience: ${label}` });
  expect(trigger.querySelectorAll("svg")).toHaveLength(2);
  expect(trigger).toHaveFocus();
  fireEvent.click(screen.getByRole("button", { name: /^post$|publish/i }));
  await waitFor(() =>
    expect(createPostAction).toHaveBeenCalledWith({
      caption: "Leg day",
      mediaUrls: [],
      visibility,
    }),
  );
});
