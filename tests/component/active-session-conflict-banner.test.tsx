import { fireEvent, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { renderWithIntl } from "../support/intl";
const mocks = vi.hoisted(() => ({
  refresh: vi.fn(),
  replace: vi.fn(),
  cancelActiveSessionAction: vi.fn(),
}));

vi.mock("next/navigation", () => ({
  useRouter: () => ({ refresh: mocks.refresh, replace: mocks.replace, push: vi.fn() }),
}));
vi.mock("@/features/roadmap/server/cancel-active-session-action", () => ({
  cancelActiveSessionAction: mocks.cancelActiveSessionAction,
}));

import { ActiveSessionConflictBanner } from "@/features/roadmap/ui/active-session-conflict-banner";

afterEach(() => {
  vi.clearAllMocks();
});

function renderBanner(afterCancelHref = "/workouts/live/plan-b") {
  return renderWithIntl(
    <ActiveSessionConflictBanner
      sessionId="session-1"
      continueHref="/workouts/live/plan-a"
      afterCancelHref={afterCancelHref}
    />,
  );
}

function startCancel() {
  fireEvent.click(screen.getByRole("button", { name: "Cancel it" }));
}

describe("ActiveSessionConflictBanner", () => {
  it("names the region by its title and shows both actions", () => {
    renderBanner();

    expect(screen.getByRole("region", { name: "You have a workout in progress" })).toBeTruthy();
    expect(screen.getByRole("link", { name: "Continue workout" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Cancel it" })).toBeTruthy();
  });

  it("links Continue to the open session's live route", () => {
    renderBanner();

    const link = screen.getByRole("link", { name: "Continue workout" });
    expect(link.getAttribute("href")).toBe("/workouts/live/plan-a");
  });

  it("asks for confirmation before cancelling", () => {
    renderBanner();

    startCancel();

    expect(screen.getByText("Cancel that workout? It ends now and can't be resumed.")).toBeTruthy();
    expect(screen.getByRole("button", { name: "Yes, cancel it" })).toBeTruthy();
    expect(mocks.cancelActiveSessionAction).not.toHaveBeenCalled();
  });

  it("goes back to the choice without cancelling when the user keeps it", () => {
    renderBanner();

    startCancel();
    fireEvent.click(screen.getByRole("button", { name: "Keep it" }));

    expect(screen.getByRole("link", { name: "Continue workout" })).toBeTruthy();
    expect(mocks.cancelActiveSessionAction).not.toHaveBeenCalled();
  });

  it("cancels once and goes to the session the user wanted to start", async () => {
    mocks.cancelActiveSessionAction.mockResolvedValue({ ok: true });
    renderBanner("/workouts/live/plan-b");

    startCancel();
    fireEvent.click(screen.getByRole("button", { name: "Yes, cancel it" }));

    await waitFor(() => expect(mocks.replace).toHaveBeenCalledWith("/workouts/live/plan-b"));
    expect(mocks.cancelActiveSessionAction).toHaveBeenCalledTimes(1);
    expect(mocks.cancelActiveSessionAction).toHaveBeenCalledWith("session-1");
  });

  it("reloads the current page after cancel when there is nowhere else to go", async () => {
    mocks.cancelActiveSessionAction.mockResolvedValue({ ok: true });
    renderWithIntl(<ActiveSessionConflictBanner sessionId="session-1" />);
    expect(screen.queryByRole("link")).toBeNull();

    startCancel();
    fireEvent.click(screen.getByRole("button", { name: "Yes, cancel it" }));

    await waitFor(() => expect(mocks.refresh).toHaveBeenCalledTimes(1));
    expect(mocks.replace).not.toHaveBeenCalled();
  });

  it("keeps the banner and announces the error when cancel fails", async () => {
    mocks.cancelActiveSessionAction.mockResolvedValue({
      ok: false,
      message: "We couldn't cancel that workout. Please try again.",
    });
    renderBanner();

    startCancel();
    fireEvent.click(screen.getByRole("button", { name: "Yes, cancel it" }));

    const alert = await screen.findByRole("alert");
    expect(alert.textContent).toBe("We couldn't cancel that workout. Please try again.");
    expect(mocks.replace).not.toHaveBeenCalled();
    expect(screen.getByRole("button", { name: "Cancel it" })).toBeTruthy();
  });
});
