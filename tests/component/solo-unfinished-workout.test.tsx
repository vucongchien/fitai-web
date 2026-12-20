import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import type { SoloMatchSummary } from "@/features/solo-match/model/solo-match.types";
import type { ActiveWorkoutSessionState } from "@/features/workout/server/get-active-workout-session";

vi.mock("@/features/roadmap/ui/active-session-conflict-banner", () => ({
  ActiveSessionConflictBanner: (props: { continueHref?: string; sessionId: string }) => (
    <div data-testid="banner" data-continue={props.continueHref} data-session={props.sessionId} />
  ),
}));

import { SoloUnfinishedWorkout } from "@/features/solo-match/ui/solo-unfinished-workout";

const MATCH = {
  checkInSeconds: 60,
  matchId: "m-1",
  readyDeadlineIso: "2026-12-20T05:01:00Z",
} as SoloMatchSummary;

function renderGuard(
  openSession: ActiveWorkoutSessionState,
  activeMatch: SoloMatchSummary | null = null,
) {
  render(
    <SoloUnfinishedWorkout activeMatch={activeMatch} openSession={openSession}>
      <p>Lobby</p>
    </SoloUnfinishedWorkout>,
  );
}

function openSession(
  planId: string,
  startedAt = "2026-12-20T04:00:00Z",
): ActiveWorkoutSessionState {
  return {
    planId,
    sessionId: "session-1",
    startedAtMs: Date.parse(startedAt),
    status: "active",
  };
}

describe("SoloUnfinishedWorkout", () => {
  it.each<ActiveWorkoutSessionState>([{ status: "none" }, { message: "down", status: "error" }])(
    "keeps the lobby open when the lookup returns $status",
    (state) => {
      renderGuard(state);
      expect(screen.getByText("Lobby")).toBeTruthy();
      expect(screen.queryByTestId("banner")).toBeNull();
    },
  );

  it("replaces the lobby with the open workout", () => {
    renderGuard(openSession("plan-a"));
    expect(screen.queryByText("Lobby")).toBeNull();
    expect(screen.getByTestId("banner").dataset.continue).toBe("/workouts/live/plan-a");
  });

  it("offers no continue link for a plan that only existed inside an old match", () => {
    renderGuard(openSession("solo-m-0-user-1"), MATCH);
    expect(screen.getByTestId("banner").dataset.continue).toBeUndefined();
  });

  it("keeps the lobby when the open session is the current match's own", () => {
    renderGuard(openSession("plan-a", "2026-12-20T05:00:30Z"), MATCH);
    expect(screen.getByText("Lobby")).toBeTruthy();
  });
});
