import { create } from "@bufbuild/protobuf";
import { describe, expect, it } from "vitest";

import {
  checkInDeadlineMs,
  computeRelativeLaneProgress,
  computeRemainingReadySeconds,
  computeSoloRepProgressPercent,
  computeTugOfWarSplit,
  createInitialMatchmakingState,
  formatChallengeScore,
  formatSecondsClock,
  mapProtoMatchToSummary,
  reduceMatchmakingState,
  resolveMatchOutcome,
  resolveParticipants,
  soloRoundDeadlineMs,
} from "@/features/solo-match/domain/match-state";
import type {
  SoloMatchSummary,
  SoloParticipantResult,
} from "@/features/solo-match/model/solo-match.types";
import {
  ParticipantViewSchema,
  SoloMatchViewSchema,
  UserSnapshotViewSchema,
} from "@/shared/api/gen/contracts/core/solo_match/v1/message/match_message_pb";

function makeMockMatch(overrides: Partial<SoloMatchSummary> = {}): SoloMatchSummary {
  return {
    challengeType: "REPS",
    endedAtIso: null,
    exerciseId: "push_up",
    exerciseName: "Push-Up",
    isDraw: false,
    matchId: "match-101",
    participants: [
      {
        avatarUrl: "",
        displayName: "You",
        isCompleted: false,
        result: "PENDING",
        scoreValue: 0,
        userId: "usr-me",
      },
      {
        avatarUrl: "",
        displayName: "Minjun Kim",
        isCompleted: false,
        result: "PENDING",
        scoreValue: 0,
        userId: "usr-opp",
      },
    ],
    readyDeadlineIso: new Date(1_700_000_045_000).toISOString(),
    startedAtIso: new Date(1_700_000_000_000).toISOString(),
    status: "PENDING_READY",
    timeoutAtIso: null,
    winnerId: "",
    ...overrides,
  };
}

describe("Solo Match Domain State & Invariants", () => {
  it("uses the earlier server timeout when it falls before the exercise ceiling", () => {
    const startedAt = 1_700_000_000_000;
    const timeoutAt = startedAt + 90_000;
    const activeMatch = makeMockMatch({
      ceilingSeconds: 300,
      startedAtIso: new Date(startedAt).toISOString(),
      status: "IN_PROGRESS",
      timeoutAtIso: new Date(timeoutAt).toISOString(),
    });

    expect(soloRoundDeadlineMs(activeMatch, startedAt + 20_000)).toBe(timeoutAt);
  });

  it("gives rep rounds ten minutes and hold rounds thirty when the match carries no ceiling", () => {
    const startedAt = 1_700_000_000_000;
    const activeMatch = makeMockMatch({ status: "IN_PROGRESS" });

    expect(soloRoundDeadlineMs(activeMatch, startedAt + 20_000)).toBe(startedAt + 600_000);
    expect(
      soloRoundDeadlineMs({ ...activeMatch, challengeType: "DURATION" }, startedAt + 20_000),
    ).toBe(startedAt + 1_800_000);
  });

  it("restores PENDING_READY match on page reload and blocks starting a duplicate queue", () => {
    const nowMs = 1_700_000_000_000;
    const activeMatch = makeMockMatch({
      readyDeadlineIso: new Date(nowMs + 42_000).toISOString(),
      status: "PENDING_READY",
    });

    const hydrated = createInitialMatchmakingState(activeMatch, nowMs);
    expect(hydrated.phase).toBe("matched");
    expect(hydrated.remainingReadySeconds).toBe(42);
    expect(hydrated.activeMatch?.matchId).toBe("match-101");

    // Attempting to start a new queue while an active match is pending ready must be blocked
    const afterQueueAttempt = reduceMatchmakingState(hydrated, { type: "START_QUEUE" });
    expect(afterQueueAttempt.phase).toBe("matched");
    expect(afterQueueAttempt.activeMatch?.matchId).toBe("match-101");
  });

  it("marks PENDING_READY match as expired if user reloads after the 60s check-in deadline", () => {
    const nowMs = 1_700_000_070_000;
    const expiredMatch = makeMockMatch({
      readyDeadlineIso: new Date(1_700_000_060_000).toISOString(),
      status: "PENDING_READY",
    });

    const state = createInitialMatchmakingState(expiredMatch, nowMs);
    expect(state.phase).toBe("expired");
    expect(state.remainingReadySeconds).toBe(0);
    expect(state.errorMessage).toContain("Check-in window expired");
  });

  it("surfaces Personal Record fallback notice at 240 seconds of queueing", () => {
    let state = createInitialMatchmakingState(null);
    state = reduceMatchmakingState(state, { type: "START_QUEUE" });
    expect(state.phase).toBe("queued");

    state = reduceMatchmakingState(state, {
      elapsedSeconds: 120,
      message: "Searching...",
      type: "STREAM_QUEUED",
    });
    expect(state.statusMessage).toBe("Searching...");

    state = reduceMatchmakingState(state, {
      elapsedSeconds: 245,
      message: "Searching...",
      type: "STREAM_QUEUED",
    });
    expect(state.statusMessage).toContain("Personal Record at 05:00");
  });

  it("transitions from matched to expired when READY_TICK reaches deadline", () => {
    const baseMs = 1_700_000_000_000;
    const match = makeMockMatch({
      readyDeadlineIso: new Date(baseMs + 5_000).toISOString(),
      status: "PENDING_READY",
    });

    let state = createInitialMatchmakingState(null, baseMs);
    state = reduceMatchmakingState(state, {
      match,
      nowMs: baseMs,
      type: "STREAM_MATCHED",
    });
    expect(state.phase).toBe("matched");
    expect(state.remainingReadySeconds).toBe(5);

    state = reduceMatchmakingState(state, {
      nowMs: baseMs + 3_000,
      type: "READY_TICK",
    });
    expect(state.phase).toBe("matched");
    expect(state.remainingReadySeconds).toBe(2);

    state = reduceMatchmakingState(state, {
      nowMs: baseMs + 5_500,
      type: "READY_TICK",
    });
    expect(state.phase).toBe("expired");
    expect(state.remainingReadySeconds).toBe(0);
  });

  it("moves a waiting match to cancelled when the opponent leaves, and stays there", () => {
    const baseMs = 1_700_000_000_000;
    const match = makeMockMatch({
      readyDeadlineIso: new Date(baseMs + 30_000).toISOString(),
      status: "PENDING_READY",
    });
    let state = reduceMatchmakingState(createInitialMatchmakingState(null, baseMs), {
      match,
      nowMs: baseMs,
      type: "STREAM_MATCHED",
    });

    state = reduceMatchmakingState(state, { type: "OPPONENT_LEFT" });
    expect(state.phase).toBe("cancelled");
    expect(state.activeMatch).toBeNull();
    expect(state.errorMessage).toMatch(/opponent left/i);

    state = reduceMatchmakingState(state, { nowMs: baseMs + 40_000, type: "READY_TICK" });
    expect(state.phase).toBe("cancelled");
  });

  it("ignores an opponent leaving once the lobby is no longer waiting", () => {
    const idle = createInitialMatchmakingState(null);
    expect(reduceMatchmakingState(idle, { type: "OPPONENT_LEFT" })).toBe(idle);
  });

  it("computes relative lane progress safely without division by zero", () => {
    expect(computeRelativeLaneProgress(0, 0)).toEqual({
      leader: "tie",
      myPercent: 0,
      opponentPercent: 0,
    });

    expect(computeRelativeLaneProgress(15, 10)).toEqual({
      leader: "me",
      myPercent: 100,
      opponentPercent: 67,
    });

    expect(computeRelativeLaneProgress(8, 16)).toEqual({
      leader: "opponent",
      myPercent: 50,
      opponentPercent: 100,
    });
  });

  it("resolves me and opponent participants accurately by userId", () => {
    const match = makeMockMatch();
    const { me, opponent } = resolveParticipants(match, "usr-opp");
    expect(me?.userId).toBe("usr-opp");
    expect(opponent?.userId).toBe("usr-me");
  });

  it("formats challenge scores and clocks cleanly", () => {
    expect(formatChallengeScore(1, "REPS")).toBe("1 rep");
    expect(formatChallengeScore(18, "REPS")).toBe("18 reps");
    expect(formatChallengeScore(45, "DURATION")).toBe("45s");
    expect(formatChallengeScore(125, "DURATION")).toBe("2m 05s");
    expect(formatSecondsClock(245)).toBe("04:05");
    expect(computeRemainingReadySeconds(null, 1000, 60)).toBe(60);
  });

  it("preserves the full invitation check-in window", () => {
    const nowMs = Date.parse("2026-11-30T10:00:00Z");
    const match = {
      ...makeMockMatch(),
      checkInSeconds: 180,
      readyDeadlineIso: "2026-11-30T10:03:00Z",
    };
    const initial = createInitialMatchmakingState(match, nowMs);
    expect(initial.remainingReadySeconds).toBe(180);
    const next = reduceMatchmakingState(initial, { type: "READY_TICK", nowMs: nowMs + 1_000 });
    expect(next.remainingReadySeconds).toBe(179);
  });

  it("computes tug-of-war split with 50/50 tie and clamped [12, 88] bounds", () => {
    expect(computeTugOfWarSplit(0, 0)).toEqual({
      delta: 0,
      leader: "tie",
      myShare: 50,
      opponentShare: 50,
    });

    expect(computeTugOfWarSplit(12, 12)).toEqual({
      delta: 0,
      leader: "tie",
      myShare: 50,
      opponentShare: 50,
    });

    // 1-0 nudges slightly (56%) instead of jumping to 88%
    expect(computeTugOfWarSplit(1, 0)).toEqual({
      delta: 1,
      leader: "me",
      myShare: 56,
      opponentShare: 44,
    });

    expect(computeTugOfWarSplit(15, 5)).toEqual({
      delta: 10,
      leader: "me",
      myShare: 88,
      opponentShare: 12,
    });

    // Extreme lead clamps at 88 / 12 so the trailing side remains visible
    expect(computeTugOfWarSplit(50, 0)).toEqual({
      delta: 50,
      leader: "me",
      myShare: 88,
      opponentShare: 12,
    });

    expect(computeTugOfWarSplit(1, 30)).toEqual({
      delta: -29,
      leader: "opponent",
      myShare: 12,
      opponentShare: 88,
    });
  });

  it("has no form percentage before receiving a score in a timed duel", () => {
    expect(
      computeSoloRepProgressPercent({
        challengeType: "DURATION",
        currentAngle: 0,
        exerciseId: "plank",
        myFormScore: null,
      }),
    ).toBeNull();
  });

  it("computes solo rep progress percent for REPS and DURATION modes", () => {
    expect(
      computeSoloRepProgressPercent({
        challengeType: "DURATION",
        currentAngle: 0,
        exerciseId: "plank",
        myFormScore: 92,
      }),
    ).toBe(92);

    // Push-up: 170 deg (start) -> 0%, 90 deg (bottom) -> 85%
    expect(
      computeSoloRepProgressPercent({
        challengeType: "REPS",
        currentAngle: 170,
        exerciseId: "push_up",
        myFormScore: 100,
      }),
    ).toBe(0);

    expect(
      computeSoloRepProgressPercent({
        challengeType: "REPS",
        currentAngle: 90,
        exerciseId: "push_up",
        myFormScore: 100,
      }),
    ).toBe(85);
  });

  it("maps proto SoloMatchView participant xp (including bigint and negative clamp)", () => {
    const view = create(SoloMatchViewSchema, {
      challengeType: "REPS",
      exerciseId: "push_up",
      exerciseName: "Push-Up",
      matchId: "m-xp-1",
      participants: [
        create(ParticipantViewSchema, {
          isCompleted: false,
          result: "PENDING",
          scoreValue: 10,
          user: create(UserSnapshotViewSchema, {
            avatarUrl: "",
            displayName: "Minjun",
            userId: "u-1",
            xp: 1250n,
          }),
        }),
        create(ParticipantViewSchema, {
          isCompleted: false,
          result: "PENDING",
          scoreValue: 8,
          user: create(UserSnapshotViewSchema, {
            avatarUrl: "",
            displayName: "Seojun",
            userId: "u-2",
            xp: -10n,
          }),
        }),
      ],
      status: "IN_PROGRESS",
    });

    const summary = mapProtoMatchToSummary(view);
    expect(summary.participants[0]?.xp).toBe(1250);
    expect(summary.participants[1]?.xp).toBe(0);
  });
});

describe(checkInDeadlineMs, () => {
  it("has no check-in deadline once the match started", () => {
    expect(checkInDeadlineMs(makeMockMatch({ status: "IN_PROGRESS" }), 1_000)).toBe(0);
  });

  it("counts the server-reported window from the local clock", () => {
    expect(checkInDeadlineMs(makeMockMatch({ readyWindowMs: 60_000 }), 1_000)).toBe(61_000);
  });

  it("falls back to the server deadline without a window", () => {
    const match = makeMockMatch();
    expect(checkInDeadlineMs(match, 1_000)).toBe(Date.parse(match.readyDeadlineIso ?? ""));
  });
});

describe(resolveMatchOutcome, () => {
  function finished(
    me: SoloParticipantResult,
    opponent: SoloParticipantResult,
    overrides: Partial<SoloMatchSummary> = {},
  ): SoloMatchSummary {
    const base = makeMockMatch({ status: "COMPLETED", ...overrides });
    return {
      ...base,
      participants: [
        { ...base.participants[0]!, result: me },
        { ...base.participants[1]!, result: opponent },
      ],
    };
  }

  it("is a forfeit for the athlete who gave up", () => {
    const match = finished("FORFEITED", "WIN", { status: "FORFEITED", winnerId: "usr-opp" });
    expect(resolveMatchOutcome(match, "usr-me")).toBe("forfeited");
  });

  it("is a win for the athlete whose rival gave up", () => {
    const match = finished("FORFEITED", "WIN", { status: "FORFEITED", winnerId: "usr-opp" });
    expect(resolveMatchOutcome(match, "usr-opp")).toBe("win");
  });

  it("is a loss when the rival won on score", () => {
    expect(resolveMatchOutcome(finished("LOSE", "WIN"), "usr-me")).toBe("loss");
    expect(
      resolveMatchOutcome(finished("PENDING", "PENDING", { winnerId: "usr-opp" }), "usr-me"),
    ).toBe("loss");
  });

  it("is a draw before any win or loss", () => {
    expect(resolveMatchOutcome(finished("DRAW", "DRAW", { isDraw: true }), "usr-me")).toBe("draw");
  });

  it("is cancelled whatever the participants recorded", () => {
    expect(
      resolveMatchOutcome(finished("PENDING", "PENDING", { status: "CANCELLED" }), "usr-me"),
    ).toBe("cancelled");
  });

  it("is only completed when nobody has a result", () => {
    expect(resolveMatchOutcome(finished("PENDING", "PENDING"), "usr-me")).toBe("completed");
  });
});
