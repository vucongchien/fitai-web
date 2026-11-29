import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  replace: vi.fn(),
  cancelActiveSessionAction: vi.fn(),
}));

vi.mock("next/navigation", () => ({
  useRouter: () => ({ replace: mocks.replace, push: vi.fn() }),
}));
vi.mock("@/features/roadmap/server/cancel-active-session-action", () => ({
  cancelActiveSessionAction: mocks.cancelActiveSessionAction,
}));

import { ActiveSessionConflictBanner } from "@/features/roadmap/ui/active-session-conflict-banner";

afterEach(() => {
  vi.clearAllMocks();
});

function renderBanner() {
  return render(
    <ActiveSessionConflictBanner sessionId="session-1" continueHref="/workouts/live/plan-1" />,
  );
}

describe("ActiveSessionConflictBanner", () => {
  it("names the region by its title and shows both actions", () => {
    renderBanner();

    expect(screen.getByRole("region", { name: "You have a workout in progress" })).toBeTruthy();
    expect(screen.getByRole("link", { name: "Continue workout" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Cancel it" })).toBeTruthy();
  });

  it("links Continue to the live route for the plan", () => {
    renderBanner();

    const link = screen.getByRole("link", { name: "Continue workout" });
    expect(link.getAttribute("href")).toBe("/workouts/live/plan-1");
  });

  it("cancels the session once and returns to roadmap without the conflict param", async () => {
    mocks.cancelActiveSessionAction.mockResolvedValue({ ok: true });
    renderBanner();

    fireEvent.click(screen.getByRole("button", { name: "Cancel it" }));

    await waitFor(() => expect(mocks.replace).toHaveBeenCalledWith("/roadmap"));
    expect(mocks.cancelActiveSessionAction).toHaveBeenCalledTimes(1);
    expect(mocks.cancelActiveSessionAction).toHaveBeenCalledWith("session-1");
  });

  it("keeps the banner and announces the error when cancel fails", async () => {
    mocks.cancelActiveSessionAction.mockResolvedValue({
      ok: false,
      message: "We couldn't cancel that workout. Please try again.",
    });
    renderBanner();

    fireEvent.click(screen.getByRole("button", { name: "Cancel it" }));

    const alert = await screen.findByRole("alert");
    expect(alert.textContent).toBe("We couldn't cancel that workout. Please try again.");
    expect(mocks.replace).not.toHaveBeenCalled();
    expect(screen.getByRole("button", { name: "Cancel it" })).toBeTruthy();
  });
});
