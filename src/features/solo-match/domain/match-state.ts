import type { Timestamp } from "@bufbuild/protobuf/wkt";

import type {
  SoloChallengeType,
  SoloMatchLobbyPhase,
  SoloMatchmakingState,
  SoloMatchStatus,
  SoloMatchSummary,
  SoloParticipant,
  SoloParticipantResult,
} from "@/features/solo-match/model/solo-match.types";
import type { SoloMatchView } from "@/shared/api/gen/contracts/core/solo_match/v1/message/match_message_pb";
import { computeAngleRomPercent } from "@/shared/motion/edge-referee";

export const CHECKIN_WINDOW_SECONDS = 60;
export const DEFAULT_SOLO_CEILING_SECONDS = 600;
// Matches the referee, which always gives hold exercises 30 minutes.
export const HOLD_SOLO_CEILING_SECONDS = 1800;
export const BOT_FALLBACK_NOTICE_SECONDS = 240;
export const BOT_FALLBACK_MAX_SECONDS = 300;

export function isActiveSoloMatch(
  match: SoloMatchSummary | null,
): match is SoloMatchSummary & { status: "PENDING_READY" | "IN_PROGRESS" } {
  return match?.status === "PENDING_READY" || match?.status === "IN_PROGRESS";
}

export function getSubmittedSoloParticipant(
  match: SoloMatchSummary | null,
  userId: string,
): SoloParticipant | undefined {
  if (!userId) return undefined;
  return match?.participants.find((player) => player.userId === userId && player.isCompleted);
}

export function timestampToIso(ts?: Timestamp): string | null {
  if (!ts) {
    return null;
  }
  const seconds = Number(ts.seconds ?? 0);
  const nanos = Number(ts.nanos ?? 0);
  if (seconds <= 0 && nanos <= 0) {
    return null;
  }
  const ms = seconds * 1000 + Math.floor(nanos / 1_000_000);
  return new Date(ms).toISOString();
}

export function normalizeChallengeType(raw: string): SoloChallengeType {
  return raw.toUpperCase() === "DURATION" ? "DURATION" : "REPS";
}

export function normalizeMatchStatus(raw: string): SoloMatchStatus {
  const upper = raw.toUpperCase();
  switch (upper) {
    case "PENDING_READY":
    case "IN_PROGRESS":
    case "COMPLETED":
    case "FORFEITED":
    case "CANCELLED": {
      return upper;
    }
    default: {
      return "PENDING_READY";
    }
  }
}

export function normalizeParticipantResult(raw: string): SoloParticipantResult {
  const upper = raw.toUpperCase();
  switch (upper) {
    case "WIN":
    case "LOSE":
    case "DRAW":
    case "FORFEITED": {
      return upper;
    }
    default: {
      return "PENDING";
    }
  }
}

export function checkInDeadlineMs(match: SoloMatchSummary | null, nowMs = Date.now()): number {
  if (match?.status !== "PENDING_READY" || !match.readyDeadlineIso) return 0;
  return match.readyWindowMs === undefined
    ? Date.parse(match.readyDeadlineIso)
    : nowMs + match.readyWindowMs;
}

export function soloCeilingSeconds(
  match: Pick<SoloMatchSummary, "ceilingSeconds" | "challengeType">,
): number {
  if (match.ceilingSeconds && match.ceilingSeconds > 0) return match.ceilingSeconds;
  return match.challengeType === "DURATION"
    ? HOLD_SOLO_CEILING_SECONDS
    : DEFAULT_SOLO_CEILING_SECONDS;
}

export function soloRoundDeadlineMs(match: SoloMatchSummary, nowMs = Date.now()): number {
  const startedAt = match.status === "IN_PROGRESS" ? Date.parse(match.startedAtIso ?? "") : NaN;
  const start = Number.isFinite(startedAt) && startedAt <= nowMs ? startedAt : nowMs;
  const timeout = Date.parse(match.timeoutAtIso ?? "");
  const roundEnd = start + soloCeilingSeconds(match) * 1000;
  return Number.isFinite(timeout) && timeout >= start ? Math.min(roundEnd, timeout) : roundEnd;
}

export function mapProtoMatchToSummary(
  view: SoloMatchView,
  serverNowMs?: number,
): SoloMatchSummary {
  const readyDeadlineIso = timestampToIso(view.readyDeadline);
  const participants: SoloParticipant[] = (view.participants ?? []).map((p) => ({
    avatarUrl: p.user?.avatarUrl ?? "",
    displayName: p.user?.displayName || "Challenger",
    isCompleted: Boolean(p.isCompleted),
    result: normalizeParticipantResult(p.result ?? "PENDING"),
    scoreValue: Number(p.scoreValue ?? 0),
    userId: p.user?.userId ?? "",
    xp: Math.max(0, Number(p.user?.xp ?? 0)),
  }));

  return {
    challengeType: normalizeChallengeType(view.challengeType ?? "REPS"),
    checkInSeconds: view.checkInSeconds > 0 ? view.checkInSeconds : CHECKIN_WINDOW_SECONDS,
    endedAtIso: timestampToIso(view.endedAt),
    exerciseId: view.exerciseId ?? "",
    exerciseName: view.exerciseName || "Solo Challenge",
    isDraw: Boolean(view.isDraw),
    matchId: view.matchId ?? "",
    participants,
    readyDeadlineIso,
    readyWindowMs:
      readyDeadlineIso && serverNowMs !== undefined
        ? Math.max(0, Date.parse(readyDeadlineIso) - serverNowMs)
        : undefined,
    startedAtIso: timestampToIso(view.startedAt),
    status: normalizeMatchStatus(view.status ?? "PENDING_READY"),
    timeoutAtIso: timestampToIso(view.timeoutAt),
    winnerId: view.winnerId ?? "",
  };
}

export function startedBeforeMatch(
  startedAtMs: number | undefined,
  match: Pick<SoloMatchSummary, "checkInSeconds" | "readyDeadlineIso">,
): boolean {
  if (startedAtMs === undefined || !match.readyDeadlineIso) {
    return false;
  }
  const checkInMs = (match.checkInSeconds ?? CHECKIN_WINDOW_SECONDS) * 1000;
  return startedAtMs < Date.parse(match.readyDeadlineIso) - checkInMs;
}

export function computeRemainingReadySeconds(
  readyDeadlineIso: string | null,
  nowMs = Date.now(),
  fallbackSeconds = CHECKIN_WINDOW_SECONDS,
): number {
  if (!readyDeadlineIso) {
    return fallbackSeconds;
  }
  const deadlineMs = Date.parse(readyDeadlineIso);
  if (Number.isNaN(deadlineMs)) {
    return fallbackSeconds;
  }
  const diffSeconds = Math.ceil((deadlineMs - nowMs) / 1000);
  return Math.max(0, Math.min(fallbackSeconds, diffSeconds));
}

export function computeRelativeLaneProgress(
  myValue: number,
  opponentValue: number,
): {
  leader: "me" | "opponent" | "tie";
  myPercent: number;
  opponentPercent: number;
} {
  const safeMy = Math.max(0, myValue);
  const safeOpp = Math.max(0, opponentValue);
  const maxVal = Math.max(safeMy, safeOpp);

  if (maxVal <= 0) {
    return {
      leader: "tie",
      myPercent: 0,
      opponentPercent: 0,
    };
  }

  const leader = safeMy > safeOpp ? "me" : safeOpp > safeMy ? "opponent" : "tie";
  return {
    leader,
    myPercent: Math.min(100, Math.round((safeMy / maxVal) * 100)),
    opponentPercent: Math.min(100, Math.round((safeOpp / maxVal) * 100)),
  };
}

export interface TugOfWarSplit {
  delta: number;
  leader: "me" | "opponent" | "tie";
  myShare: number;
  opponentShare: number;
}

const TUG_OF_WAR_MIN_SHARE = 12;
const TUG_OF_WAR_MAX_SHARE = 88;
const TUG_OF_WAR_MAX_SWING_DELTA = 6;

export function computeTugOfWarSplit(myValue: number, opponentValue: number): TugOfWarSplit {
  const safeMy = Math.max(0, myValue);
  const safeOpp = Math.max(0, opponentValue);
  const delta = safeMy - safeOpp;
  const leader: TugOfWarSplit["leader"] = delta > 0 ? "me" : delta < 0 ? "opponent" : "tie";

  if (safeMy === safeOpp) {
    return {
      delta: 0,
      leader: "tie",
      myShare: 50,
      opponentShare: 50,
    };
  }

  // Linear delta-step model: each rep advantage nudges the slider proportionally
  // rather than jumping directly to the boundary on early reps (e.g. 1-0).
  const clampedDelta = Math.max(
    -TUG_OF_WAR_MAX_SWING_DELTA,
    Math.min(TUG_OF_WAR_MAX_SWING_DELTA, delta),
  );
  const maxSwing = (TUG_OF_WAR_MAX_SHARE - TUG_OF_WAR_MIN_SHARE) / 2; // 38%
  const rawMyShare = Math.round(50 + (clampedDelta / TUG_OF_WAR_MAX_SWING_DELTA) * maxSwing);
  const myShare = Math.max(TUG_OF_WAR_MIN_SHARE, Math.min(TUG_OF_WAR_MAX_SHARE, rawMyShare));

  return {
    delta,
    leader,
    myShare,
    opponentShare: 100 - myShare,
  };
}

const SOLO_EXERCISE_ROM_TABLE: Record<string, { endDeg: number; startDeg: number }> = {
  bicep_curl: { endDeg: 45, startDeg: 160 },
  lunge: { endDeg: 90, startDeg: 170 },
  push_up: { endDeg: 90, startDeg: 170 },
  sit_up: { endDeg: 55, startDeg: 145 },
  squat: { endDeg: 90, startDeg: 170 },
};

const DEFAULT_SOLO_ROM = { endDeg: 90, startDeg: 170 };

export function resolveSoloExerciseRomBounds(exerciseId: string): {
  endDeg: number;
  startDeg: number;
} {
  const normalized = exerciseId.trim().toLowerCase().replace(/-/g, "_");
  for (const [key, bounds] of Object.entries(SOLO_EXERCISE_ROM_TABLE)) {
    if (normalized === key || normalized.includes(key)) {
      return bounds;
    }
  }
  return DEFAULT_SOLO_ROM;
}

export function computeSoloRepProgressPercent(params: {
  challengeType: SoloChallengeType;
  currentAngle: number;
  exerciseId: string;
  myFormScore: number | null;
}): number | null {
  if (params.challengeType === "DURATION") {
    if (params.myFormScore === null) return null;
    return Math.max(0, Math.min(100, Math.round(params.myFormScore)));
  }

  const { startDeg, endDeg } = resolveSoloExerciseRomBounds(params.exerciseId);
  return computeAngleRomPercent(params.currentAngle, startDeg, endDeg);
}

export function resolveParticipants(
  match: SoloMatchSummary,
  currentUserId: string,
): {
  me: SoloParticipant | null;
  opponent: SoloParticipant | null;
} {
  const list = match.participants;
  if (list.length === 0) {
    return { me: null, opponent: null };
  }
  if (!currentUserId) {
    return {
      me: list[0] ?? null,
      opponent: list[1] ?? null,
    };
  }
  const me = list.find((p) => p.userId === currentUserId) ?? list[0] ?? null;
  const opponent = list.find((p) => p !== me) ?? null;
  return { me, opponent };
}

export type MatchOutcome = "cancelled" | "draw" | "win" | "loss" | "forfeited" | "completed";

/** How a finished match ended for the athlete; "completed" means no result was recorded. */
export function resolveMatchOutcome(match: SoloMatchSummary, currentUserId: string): MatchOutcome {
  const { me, opponent } = resolveParticipants(match, currentUserId);
  if (match.status === "CANCELLED") {
    return "cancelled";
  }
  if (match.isDraw || me?.result === "DRAW") {
    return "draw";
  }
  if (
    me?.result === "WIN" ||
    (Boolean(match.winnerId) && Boolean(me?.userId) && match.winnerId === me?.userId)
  ) {
    return "win";
  }
  if (me?.result === "FORFEITED") {
    return "forfeited";
  }
  if (
    me?.result === "LOSE" ||
    opponent?.result === "WIN" ||
    (Boolean(match.winnerId) && Boolean(me?.userId) && match.winnerId !== me?.userId)
  ) {
    return "loss";
  }
  if (match.status === "FORFEITED") {
    return "forfeited";
  }
  return "completed";
}

export function formatChallengeScore(value: number, challengeType: SoloChallengeType): string {
  const rounded = Math.max(0, Math.round(value));
  if (challengeType === "DURATION") {
    const mins = Math.floor(rounded / 60);
    const secs = rounded % 60;
    return mins > 0 ? `${mins}m ${String(secs).padStart(2, "0")}s` : `${secs}s`;
  }
  return `${rounded} ${rounded === 1 ? "rep" : "reps"}`;
}

export function formatSecondsClock(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
}

export type MatchmakingAction =
  | { type: "START_QUEUE" }
  | { elapsedSeconds: number; message?: string; type: "STREAM_QUEUED" }
  | { match: SoloMatchSummary; nowMs?: number; type: "STREAM_MATCHED" }
  | { message?: string; type: "STREAM_CANCELLED" }
  | { message?: string; type: "STREAM_TIMEOUT" }
  | { errorCode?: "connection"; errorMessage: string; type: "STREAM_ERROR" }
  | { type: "OPEN_INVITE" }
  | { nowMs?: number; type: "READY_TICK" }
  | { activeMatch: SoloMatchSummary | null; nowMs?: number; type: "HYDRATE_ACTIVE_MATCH" }
  | {
      activeMatch: SoloMatchSummary | null;
      expectedMatchId: string | null;
      type: "REVALIDATE_ACTIVE_MATCH";
    }
  | { type: "OPPONENT_LEFT" }
  | { type: "RESET_TO_IDLE" };

export function createInitialMatchmakingState(
  activeMatch: SoloMatchSummary | null,
  nowMs = Date.now(),
): SoloMatchmakingState {
  if (isActiveSoloMatch(activeMatch)) {
    if (activeMatch.status === "PENDING_READY") {
      const remaining = computeRemainingReadySeconds(
        activeMatch.readyDeadlineIso,
        nowMs,
        activeMatch.checkInSeconds,
      );
      if (remaining <= 0) {
        return {
          activeMatch,
          elapsedSeconds: 0,
          errorMessage: "Check-in window expired before both players entered the arena.",
          phase: "expired",
          remainingReadySeconds: 0,
          statusMessage: "Match check-in expired",
        };
      }
      return {
        activeMatch,
        elapsedSeconds: 0,
        errorMessage: null,
        phase: "matched",
        remainingReadySeconds: remaining,
        statusMessage: "Match ready — enter the arena before the timer expires",
      };
    }

    return {
      activeMatch,
      elapsedSeconds: 0,
      errorMessage: null,
      phase: "matched",
      remainingReadySeconds: CHECKIN_WINDOW_SECONDS,
      statusMessage: "Match in progress — resume your live duel",
    };
  }

  return {
    activeMatch: null,
    elapsedSeconds: 0,
    errorMessage: null,
    phase: "idle",
    remainingReadySeconds: CHECKIN_WINDOW_SECONDS,
    statusMessage: "Ready to find an opponent",
  };
}

export function reduceMatchmakingState(
  state: SoloMatchmakingState,
  action: MatchmakingAction,
): SoloMatchmakingState {
  switch (action.type) {
    case "HYDRATE_ACTIVE_MATCH": {
      return createInitialMatchmakingState(action.activeMatch, action.nowMs ?? Date.now());
    }

    case "REVALIDATE_ACTIVE_MATCH": {
      const previous = state.activeMatch;
      const current = action.activeMatch;
      if (
        (state.phase !== "idle" && state.phase !== "matched" && state.phase !== "expired") ||
        (previous?.matchId ?? null) !== action.expectedMatchId
      ) {
        return state;
      }
      if (previous && current && previous.matchId === current.matchId) {
        if (previous.status === "IN_PROGRESS" && current.status === "PENDING_READY") return state;
        if (previous.status === current.status) {
          const participants = current.participants.map((player) =>
            player.isCompleted
              ? player
              : (getSubmittedSoloParticipant(previous, player.userId) ?? player),
          );
          return { ...state, activeMatch: { ...current, participants } };
        }
      }
      return createInitialMatchmakingState(current);
    }

    case "START_QUEUE": {
      // Prevent starting a new queue if an active match is already waiting or in progress
      if (
        state.phase === "matched" &&
        state.activeMatch &&
        (state.activeMatch.status === "PENDING_READY" || state.activeMatch.status === "IN_PROGRESS")
      ) {
        return state;
      }
      return {
        activeMatch: null,
        elapsedSeconds: 0,
        errorMessage: null,
        phase: "queued",
        remainingReadySeconds: CHECKIN_WINDOW_SECONDS,
        statusMessage: "Searching for an opponent...",
      };
    }

    case "STREAM_QUEUED": {
      const elapsed = Math.max(0, action.elapsedSeconds);
      const isApproachingFallback = elapsed >= BOT_FALLBACK_NOTICE_SECONDS;
      return {
        ...state,
        elapsedSeconds: elapsed,
        errorMessage: null,
        phase: "queued",
        statusMessage: isApproachingFallback
          ? "No live challenger yet — matching against your Personal Record at 05:00"
          : action.message || "Searching for an opponent...",
      };
    }

    case "STREAM_MATCHED": {
      const remaining = computeRemainingReadySeconds(
        action.match.readyDeadlineIso,
        action.nowMs ?? Date.now(),
        action.match.checkInSeconds,
      );
      const nextPhase: SoloMatchLobbyPhase = remaining <= 0 ? "expired" : "matched";
      return {
        activeMatch: action.match,
        elapsedSeconds: state.elapsedSeconds,
        errorMessage:
          nextPhase === "expired"
            ? "Check-in window expired before both players entered the arena."
            : null,
        phase: nextPhase,
        remainingReadySeconds: remaining,
        statusMessage:
          nextPhase === "expired"
            ? "Match check-in expired"
            : "Opponent found! Enter the arena before check-in expires.",
      };
    }

    case "READY_TICK": {
      if (state.phase !== "matched" || !state.activeMatch) {
        return state;
      }
      if (state.activeMatch.status === "IN_PROGRESS") {
        return state;
      }
      const remaining = state.activeMatch.readyDeadlineIso
        ? computeRemainingReadySeconds(
            state.activeMatch.readyDeadlineIso,
            action.nowMs ?? Date.now(),
            state.activeMatch.checkInSeconds,
          )
        : Math.max(0, state.remainingReadySeconds - 1);

      if (remaining <= 0) {
        return {
          ...state,
          errorMessage: "Check-in window expired before both players entered the arena.",
          phase: "expired",
          remainingReadySeconds: 0,
          statusMessage: "Match check-in expired",
        };
      }
      return {
        ...state,
        remainingReadySeconds: remaining,
      };
    }

    case "STREAM_CANCELLED": {
      return {
        activeMatch: null,
        elapsedSeconds: 0,
        errorMessage: null,
        phase: "idle",
        remainingReadySeconds: CHECKIN_WINDOW_SECONDS,
        statusMessage: action.message || "Queue search cancelled",
      };
    }

    case "STREAM_TIMEOUT": {
      return {
        activeMatch: null,
        elapsedSeconds: state.elapsedSeconds,
        errorMessage: action.message || "Matchmaking timed out. Please try again.",
        phase: "error",
        remainingReadySeconds: CHECKIN_WINDOW_SECONDS,
        statusMessage: "Matchmaking timed out",
      };
    }

    case "OPEN_INVITE":
      return { ...state, phase: "open-invite", errorMessage: "You have an open invite." };
    case "STREAM_ERROR": {
      return {
        ...state,
        errorCode: action.errorCode,
        errorMessage: action.errorMessage,
        phase: "error",
        statusMessage: "Connection interrupted",
      };
    }

    case "OPPONENT_LEFT": {
      if (state.phase !== "matched") {
        return state;
      }
      return {
        activeMatch: null,
        elapsedSeconds: 0,
        errorMessage:
          "Your opponent left before the duel started. Nobody wins or loses — find a new opponent whenever you are ready.",
        phase: "cancelled",
        remainingReadySeconds: CHECKIN_WINDOW_SECONDS,
        statusMessage: "Opponent left the match",
      };
    }

    case "RESET_TO_IDLE": {
      return {
        activeMatch: null,
        elapsedSeconds: 0,
        errorMessage: null,
        phase: "idle",
        remainingReadySeconds: CHECKIN_WINDOW_SECONDS,
        statusMessage: "Ready to find an opponent",
      };
    }
  }
}
