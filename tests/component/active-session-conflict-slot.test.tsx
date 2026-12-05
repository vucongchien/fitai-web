import { screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { renderWithIntl } from "../support/intl";
const mocks = vi.hoisted(() => ({
  getActiveWorkoutSession: vi.fn(),
}));

vi.mock("server-only", () => ({}));
vi.mock("@/features/workout/server/get-active-workout-session", () => ({
  getActiveWorkoutSession: mocks.getActiveWorkoutSession,
}));
vi.mock("@/features/roadmap/ui/active-session-conflict-banner", () => ({
  ActiveSessionConflictBanner: (props: {
    sessionId: string;
    continueHref: string;
    afterCancelHref: string;
  }) => (
    <div
      data-testid="banner"
      data-session={props.sessionId}
      data-continue={props.continueHref}
      data-after-cancel={props.afterCancelHref}
    />
  ),
}));

import { ActiveSessionConflictSlot } from "@/features/roadmap/ui/active-session-conflict-slot";

afterEach(() => {
  vi.clearAllMocks();
});

async function renderSlot(params: { conflict?: string; next?: string }) {
  const node = await ActiveSessionConflictSlot({ searchParams: Promise.resolve(params) });
  return renderWithIntl(<>{node}</>);
}

const ACTIVE = { status: "active", sessionId: "session-1", planId: "plan-a" } as const;

describe("ActiveSessionConflictSlot", () => {
  it("does not look up the session without the conflict param", async () => {
    const { container } = await renderSlot({});

    expect(container.textContent).toBe("");
    expect(mocks.getActiveWorkoutSession).not.toHaveBeenCalled();
  });

  it("ignores other conflict values", async () => {
    await renderSlot({ conflict: "something_else" });

    expect(mocks.getActiveWorkoutSession).not.toHaveBeenCalled();
  });

  it("passes the open session and the requested live session to the banner", async () => {
    mocks.getActiveWorkoutSession.mockResolvedValue(ACTIVE);

    await renderSlot({ conflict: "active_session", next: "/workouts/live/plan-b" });

    const banner = screen.getByTestId("banner");
    expect(banner.dataset.session).toBe("session-1");
    expect(banner.dataset.continue).toBe("/workouts/live/plan-a");
    expect(banner.dataset.afterCancel).toBe("/workouts/live/plan-b");
  });

  it("falls back to /roadmap when next is not a live session path", async () => {
    mocks.getActiveWorkoutSession.mockResolvedValue(ACTIVE);

    await renderSlot({ conflict: "active_session", next: "https://evil.example" });

    expect(screen.getByTestId("banner").dataset.afterCancel).toBe("/roadmap");
  });

  it("renders nothing when the session already ended", async () => {
    mocks.getActiveWorkoutSession.mockResolvedValue({ status: "none" });

    const { container } = await renderSlot({ conflict: "active_session" });

    expect(container.textContent).toBe("");
  });

  it("shows a short note when the lookup fails", async () => {
    mocks.getActiveWorkoutSession.mockResolvedValue({
      status: "error",
      message: "We couldn't check your current workout.",
    });

    await renderSlot({ conflict: "active_session" });

    expect(screen.getByText("We couldn't check your current workout.")).toBeTruthy();
  });
});
