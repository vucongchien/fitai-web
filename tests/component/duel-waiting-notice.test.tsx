import { fireEvent, screen, waitFor } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { DuelWaitingNotice } from "@/features/solo-match/ui/duel-waiting-notice";

import { renderWithIntl } from "../support/intl";

vi.mock<typeof import("next/link")>(import("next/link"), () => ({
  default: ({ children, href, ...props }: React.ComponentPropsWithRef<"a">) => (
    <a href={href as string} {...props}>
      {children}
    </a>
  ),
}));

const base = { opponent: "Jihoon", player: "Minjun", seconds: 40, onRetry: vi.fn() };

describe("DuelWaitingNotice", () => {
  it("lets the player leave while waiting for the opponent", async () => {
    const onLeave = vi.fn().mockResolvedValue(null);
    renderWithIntl(<DuelWaitingNotice {...base} onLeave={onLeave} state="waiting" />);

    fireEvent.click(screen.getByRole("button", { name: "Leave match" }));
    fireEvent.click(screen.getByRole("button", { name: "Yes, leave" }));

    await waitFor(() => expect(onLeave).toHaveBeenCalledTimes(1));
  });

  it("shows why leaving failed and keeps the player in the arena", async () => {
    const onLeave = vi.fn().mockResolvedValue("The duel has already started.");
    renderWithIntl(<DuelWaitingNotice {...base} onLeave={onLeave} state="waiting" />);

    fireEvent.click(screen.getByRole("button", { name: "Leave match" }));
    fireEvent.click(screen.getByRole("button", { name: "Yes, leave" }));

    expect(await screen.findByRole("alert")).toHaveTextContent("The duel has already started.");
  });

  it("explains an opponent who left and offers the way back", () => {
    renderWithIntl(<DuelWaitingNotice {...base} onLeave={vi.fn()} state="left" />);

    expect(screen.getByRole("heading", { name: "Jihoon left the match" })).toBeInTheDocument();
    expect(screen.getByText(/nobody wins or loses/i)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Return to Solo Challenge" })).toHaveAttribute(
      "href",
      "/challenge",
    );
    expect(screen.queryByRole("button", { name: "Leave match" })).toBeNull();
  });

  it("offers no way to leave once the duel has started", () => {
    renderWithIntl(<DuelWaitingNotice {...base} state="error" />);
    expect(screen.getByRole("button", { name: "Reconnect" })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Leave match" })).toBeNull();
  });
});
