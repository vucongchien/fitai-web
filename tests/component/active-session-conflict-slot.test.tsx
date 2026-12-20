import { screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { renderWithIntl } from "../support/intl";
const mocks = vi.hoisted(() => ({
  getActiveWorkoutSession: vi.fn(),
  getChallengeLobbyData: vi.fn(),
}));

vi.mock("server-only", () => ({}));
vi.mock("@/features/workout/server/get-active-workout-session", () => ({
  getActiveWorkoutSession: mocks.getActiveWorkoutSession,
}));
vi.mock("@/features/solo-match/server/get-challenge-page-data", () => ({
  getChallengeLobbyData: mocks.getChallengeLobbyData,
}));
vi.mock("@/features/roadmap/ui/active-session-conflict-banner", () => ({
  ActiveSessionConflictBanner: (props: {
    sessionId: string;
    continueHref: string;
    afterCancelHref?: string;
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

beforeEach(() => {
  mocks.getChallengeLobbyData.mockResolvedValue({ activeMatch: null, currentUserId: "user-1" });
});

afterEach(() => {
  vi.clearAllMocks();
});

async function renderSlot(params: { conflict?: string; next?: string }) {
  const node = await ActiveSessionConflictSlot({ searchParams: Promise.resolve(params) });
  return renderWithIntl(<>{node}</>);
}

const ACTIVE = { status: "active", sessionId: "session-1", planId: "plan-a" } as const;

describe("ActiveSessionConflictSlot", () => {
  it("shows the open session on a plain visit and stays on the page after cancel", async () => {
    mocks.getActiveWorkoutSession.mockResolvedValue(ACTIVE);

    await renderSlot({});

    const banner = screen.getByTestId("banner");
    expect(banner.dataset.session).toBe("session-1");
    expect(banner.dataset.afterCancel).toBeUndefined();
  });

  it("stays quiet on a plain visit when the lookup fails", async () => {
    mocks.getActiveWorkoutSession.mockResolvedValue({ status: "error", message: "Nope" });

    const { container } = await renderSlot({});

    expect(container.textContent).toBe("");
  });

  it("offers cancel for the active match's own session only after a conflict", async () => {
    mocks.getActiveWorkoutSession.mockResolvedValue({
      ...ACTIVE,
      startedAtMs: Date.parse("2026-12-20T05:00:30Z"),
    });
    mocks.getChallengeLobbyData.mockResolvedValue({
      activeMatch: {
        checkInSeconds: 60,
        matchId: "m-1",
        readyDeadlineIso: "2026-12-20T05:01:00Z",
      },
      currentUserId: "user-1",
    });

    await renderSlot({});
    expect(screen.queryByTestId("banner")).toBeNull();

    await renderSlot({ conflict: "active_session" });
    expect(screen.getByTestId("banner").dataset.continue).toBe("/challenge/m-1");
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
