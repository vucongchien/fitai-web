"use client";

import { Code, ConnectError } from "@connectrpc/connect";
import { useCallback, useReducer, useRef, useSyncExternalStore } from "react";

import {
  cancelMatchQueueClient,
  fetchActiveMatchClient,
  streamJoinQueue,
} from "@/features/solo-match/api/solo-match-client";
import {
  checkInDeadlineMs,
  createInitialMatchmakingState,
  reduceMatchmakingState,
} from "@/features/solo-match/domain/match-state";
import { triggerSoloHaptic } from "@/features/solo-match/domain/solo-feedback";
import { waitForCheckInOutcome } from "@/features/solo-match/model/check-in-outcome";
import { leaveSoloMatch } from "@/features/solo-match/model/leave-match";
import type { SoloMatchSummary } from "@/features/solo-match/model/solo-match.types";

export function useMatchmaking(initialActiveMatch: SoloMatchSummary | null) {
  const [state, dispatch] = useReducer(reduceMatchmakingState, initialActiveMatch, (match) =>
    createInitialMatchmakingState(match),
  );

  const abortRef = useRef<AbortController | null>(null);

  const refreshActiveMatch = useCallback(async () => {
    try {
      const active = await fetchActiveMatchClient();
      if (active) {
        dispatch({ activeMatch: active, type: "HYDRATE_ACTIVE_MATCH" });
      }
      return Boolean(active);
    } catch {
      return false;
    }
  }, []);

  // Revalidate active match on mount if none was hydrated from SSR
  const hydratedRef = useRef(false);
  if (!hydratedRef.current && !initialActiveMatch && typeof window !== "undefined") {
    hydratedRef.current = true;
    void refreshActiveMatch();
  }

  // Tick the server check-in window while the match is waiting.
  const isTicking =
    state.phase === "matched" &&
    Boolean(state.activeMatch) &&
    state.activeMatch?.status !== "IN_PROGRESS";

  const subscribeCountdown = useCallback(
    (onStoreChange: () => void) => {
      if (!isTicking) {
        return () => {};
      }
      const timer = window.setInterval(() => {
        dispatch({ nowMs: Date.now(), type: "READY_TICK" });
        onStoreChange();
      }, 1000);

      return () => window.clearInterval(timer);
    },
    [isTicking],
  );

  useSyncExternalStore(
    subscribeCountdown,
    () => state.remainingReadySeconds,
    () => 60,
  );

  // Cleanup stream on unmount
  const subscribeUnmount = useCallback(() => {
    return () => {
      abortRef.current?.abort();
    };
  }, []);

  useSyncExternalStore(
    subscribeUnmount,
    () => true,
    () => true,
  );

  const startQueue = useCallback(async () => {
    if (state.phase === "queued") {
      return;
    }
    if (
      state.phase === "matched" &&
      state.activeMatch &&
      (state.activeMatch.status === "PENDING_READY" || state.activeMatch.status === "IN_PROGRESS")
    ) {
      return;
    }

    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;

    dispatch({ type: "START_QUEUE" });

    try {
      await streamJoinQueue({
        onCancelled: (message) => {
          dispatch({ message, type: "STREAM_CANCELLED" });
        },
        onMatched: (match) => {
          triggerSoloHaptic([80, 40, 120]);
          dispatch({ match, nowMs: Date.now(), type: "STREAM_MATCHED" });
        },
        onQueued: (elapsedSeconds, message) => {
          dispatch({ elapsedSeconds, message, type: "STREAM_QUEUED" });
        },
        onTimeout: (message) => {
          dispatch({ message, type: "STREAM_TIMEOUT" });
        },
        signal: controller.signal,
      });
    } catch (err) {
      if (controller.signal.aborted) {
        return;
      }
      const code = ConnectError.from(err).code;
      if (code === Code.AlreadyExists) {
        dispatch({ type: "OPEN_INVITE" });
        return;
      }
      if (code === Code.FailedPrecondition && (await refreshActiveMatch())) return;

      dispatch({
        errorCode: "connection",
        errorMessage: "Unable to connect to matchmaking right now. Please try again.",
        type: "STREAM_ERROR",
      });
    }
  }, [state.phase, state.activeMatch, refreshActiveMatch]);

  const cancelQueue = useCallback(async () => {
    abortRef.current?.abort();
    abortRef.current = null;
    dispatch({ message: "Search cancelled", type: "STREAM_CANCELLED" });
    try {
      await cancelMatchQueueClient("");
    } catch {
      // Stream abort already triggers server-side cancellation via ctx.Done()
    }
  }, []);

  const waitingMatch =
    state.phase === "matched" && state.activeMatch?.status === "PENDING_READY"
      ? state.activeMatch
      : null;
  const waitingMatchRef = useRef(waitingMatch);
  waitingMatchRef.current = waitingMatch;
  const waitingMatchId = waitingMatch?.matchId ?? null;

  // While the check-in runs, notice at once when the opponent backs out.
  const subscribeOpponentLeft = useCallback(() => {
    const match = waitingMatchRef.current;
    if (!waitingMatchId || !match) {
      return () => {};
    }
    const controller = new AbortController();
    void waitForCheckInOutcome({
      deadlineMs: checkInDeadlineMs(match),
      matchId: waitingMatchId,
      signal: controller.signal,
    }).then((outcome) => {
      if (outcome === "left") dispatch({ type: "OPPONENT_LEFT" });
    });
    return () => controller.abort();
  }, [waitingMatchId]);

  useSyncExternalStore(
    subscribeOpponentLeft,
    () => waitingMatchId,
    () => null,
  );

  const leaveMatch = useCallback(async () => {
    if (!waitingMatchId) {
      return null;
    }
    const error = await leaveSoloMatch(waitingMatchId);
    if (!error) dispatch({ type: "RESET_TO_IDLE" });
    return error;
  }, [waitingMatchId]);

  const resetToIdle = useCallback(() => {
    abortRef.current?.abort();
    abortRef.current = null;
    dispatch({ type: "RESET_TO_IDLE" });
  }, []);

  return {
    cancelQueue,
    leaveMatch,
    refreshActiveMatch,
    resetToIdle,
    startQueue,
    state,
  };
}
