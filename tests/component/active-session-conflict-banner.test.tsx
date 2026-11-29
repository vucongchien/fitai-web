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
    <ActiveSessionConflictBanner
      sessionId="session-1"
      planId="plan-1"
      continueHref="/workouts/live/plan-1"
    />,
  );
}

describe("ActiveSessionConflictBanner", () => {
  it("shows the title and both actions", () => {
    renderBanner();

    expect(screen.getByText("Bạn đang có một buổi tập chưa kết thúc")).toBeTruthy();
    expect(screen.getByRole("link", { name: "Tiếp tục buổi đang mở" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Hủy buổi đó" })).toBeTruthy();
  });

  it("links Continue to the live route for the plan", () => {
    renderBanner();

    const link = screen.getByRole("link", { name: "Tiếp tục buổi đang mở" });
    expect(link.getAttribute("href")).toBe("/workouts/live/plan-1");
  });

  it("cancels the session once and returns to roadmap without the conflict param", async () => {
    mocks.cancelActiveSessionAction.mockResolvedValue({ ok: true });
    renderBanner();

    fireEvent.click(screen.getByRole("button", { name: "Hủy buổi đó" }));

    await waitFor(() => expect(mocks.replace).toHaveBeenCalledWith("/roadmap"));
    expect(mocks.cancelActiveSessionAction).toHaveBeenCalledTimes(1);
    expect(mocks.cancelActiveSessionAction).toHaveBeenCalledWith("session-1");
  });

  it("keeps the banner and shows the error when cancel fails", async () => {
    mocks.cancelActiveSessionAction.mockResolvedValue({
      ok: false,
      message: "Không thể hủy buổi tập. Vui lòng thử lại.",
    });
    renderBanner();

    fireEvent.click(screen.getByRole("button", { name: "Hủy buổi đó" }));

    expect(await screen.findByText("Không thể hủy buổi tập. Vui lòng thử lại.")).toBeTruthy();
    expect(mocks.replace).not.toHaveBeenCalled();
    expect(screen.getByRole("button", { name: "Hủy buổi đó" })).toBeTruthy();
  });
});
