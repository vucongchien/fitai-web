import { fireEvent, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { searchPostsAction } from "@/features/social/server/social-actions";
import { PostSearch } from "@/features/social/ui/post-search";

import { renderWithIntl } from "../../support/intl";

vi.mock("@/features/social/server/social-actions", () => ({ searchPostsAction: vi.fn() }));
vi.mock("@/features/social/ui/feed-card", () => ({
  FeedCard: ({ item }: { item: { caption: string } }) => <article>{item.caption}</article>,
}));

describe("post search", () => {
  beforeEach(() => vi.resetAllMocks());

  it("submits a query and displays the empty state", async () => {
    vi.mocked(searchPostsAction).mockResolvedValue({ items: [], nextCursor: "" });
    renderWithIntl(<PostSearch onClose={() => {}} />);
    fireEvent.change(screen.getByLabelText("Search posts", { selector: "input" }), {
      target: { value: "squat" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Search posts" }));
    expect(await screen.findByText("No posts found.")).toBeDefined();
    expect(searchPostsAction).toHaveBeenCalledWith("squat", "");
  });

  it("shows an error when the search fails", async () => {
    vi.mocked(searchPostsAction).mockRejectedValue(new Error("offline"));
    renderWithIntl(<PostSearch onClose={() => {}} />);
    fireEvent.change(screen.getByLabelText("Search posts", { selector: "input" }), {
      target: { value: "squat" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Search posts" }));
    await waitFor(() =>
      expect(screen.getByRole("alert").textContent).toContain("Unable to search"),
    );
  });
});
