import { render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  getActiveWorkoutSession: vi.fn(),
}));

vi.mock("server-only", () => ({}));
vi.mock("next/navigation", () => ({
  useRouter: () => ({ replace: vi.fn(), push: vi.fn() }),
}));
vi.mock("@/features/workout/server/get-active-workout-session", () => ({
  getActiveWorkoutSession: mocks.getActiveWorkoutSession,
}));
vi.mock("@/features/roadmap/server/cancel-active-session-action", () => ({
  cancelActiveSessionAction: vi.fn(),
}));

import { ActiveSessionConflictSlot } from "@/features/roadmap/ui/active-session-conflict-slot";

afterEach(() => {
  vi.clearAllMocks();
});

async function renderSlot(conflict?: string) {
  const node = await ActiveSessionConflictSlot({ searchParams: Promise.resolve({ conflict }) });
  return render(<>{node}</>);
}

describe("ActiveSessionConflictSlot", () => {
  it("does not look up the session without the conflict param", async () => {
    const { container } = await renderSlot(undefined);

    expect(container.textContent).toBe("");
    expect(mocks.getActiveWorkoutSession).not.toHaveBeenCalled();
  });

  it("ignores other conflict values", async () => {
    await renderSlot("something_else");

    expect(mocks.getActiveWorkoutSession).not.toHaveBeenCalled();
  });

  it("renders the banner with a Continue link to the active plan", async () => {
    mocks.getActiveWorkoutSession.mockResolvedValue({
      status: "active",
      sessionId: "session-1",
      planId: "plan-1",
    });

    await renderSlot("active_session");

    const link = screen.getByRole("link", { name: "Continue workout" });
    expect(link.getAttribute("href")).toBe("/workouts/live/plan-1");
  });

  it("renders nothing when the session already ended", async () => {
    mocks.getActiveWorkoutSession.mockResolvedValue({ status: "none" });

    const { container } = await renderSlot("active_session");

    expect(container.textContent).toBe("");
  });

  it("shows a short note when the lookup fails", async () => {
    mocks.getActiveWorkoutSession.mockResolvedValue({
      status: "error",
      message: "We couldn't check your current workout.",
    });

    await renderSlot("active_session");

    expect(screen.getByText("We couldn't check your current workout.")).toBeTruthy();
  });
});
