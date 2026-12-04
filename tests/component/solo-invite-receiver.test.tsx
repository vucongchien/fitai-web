import { fireEvent, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { InviteReceiverView } from "@/features/solo-match/ui/invite-receiver-view";

import { renderWithIntl } from "../support/intl";

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn() }) }));

describe(InviteReceiverView, () => {
  it("shows a selectable full link when the embedded browser blocks clipboard access", async () => {
    renderWithIntl(
      <InviteReceiverView
        code="ABCDEFGH"
        embedded
        invite={{ name: "Solo Host", avatarUrl: "", remainingSeconds: 45 }}
      />,
    );

    fireEvent.click(screen.getByRole("button", { name: "Copy link" }));

    const link = await screen.findByRole<HTMLInputElement>("textbox", { name: "Invitation link" });
    expect(link.value).toBe(`${window.location.origin}/challenge/invite/ABCDEFGH`);
    expect(link).toHaveAttribute("readonly");
  });
});
