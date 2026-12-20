"use client";

import { Code, ConnectError } from "@connectrpc/connect";
import { useCallback, useReducer, useRef, useState, useSyncExternalStore } from "react";

import {
  cancelMatchQueueClient,
  fetchActiveMatchClient,
  fetchMatchByIdClient,
  streamJoinQueue,
} from "@/features/solo-match/api/solo-match-client";
import {
  checkInDeadlineMs,
  createInitialMatchmakingState,
  isActiveSoloMatch,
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
  const pendingCancel = useRef<Promise<unknown> | null>(null);

  const currentMatchId = state.activeMatch?.matchId ?? null;
  const [recovery, setRecovery] = useState<"checking" | "ready" | "error">(
    isActiveSoloMatch(initialActiveMatch) ? "checking" : "ready",
  );
  const recoveredMatchId = useRef<string | null>(null);
  const settledMatchId = useRef<string | null>(null);
  const retryRecovery = useRef<(() => void) | null>(null);
  const shouldRevalidate =
    state.phase === "idle" || state.phase === "matched" || state.phase === "expired";
  const inProgress = state.activeMatch?.status === "IN_PROGRESS";
  const subscribeActiveMatch = useCallback(() => {
    if (!shouldRevalidate) return () => {};
    const controller = new AbortController();
    let nextCheck: ReturnType<typeof setTimeout> | undefined;

    async function revalidate(verifyBeforeShowing = false) {
      if (verifyBeforeShowing) setRecovery("checking");
      try {
        const activeMatch = currentMatchId
          ? await fetchMatchByIdClient(currentMatchId, controller.signal)
          : await fetchActiveMatchClient(controller.signal);
        if (!controller.signal.aborted) {
          if (currentMatchId && !isActiveSoloMatch(activeMatch)) {
            settledMatchId.current = currentMatchId;
          }
          const eligibleMatch =
            activeMatch?.matchId === settledMatchId.current ? null : activeMatch;
          if (currentMatchId) recoveredMatchId.current = currentMatchId;
          setRecovery(!currentMatchId && isActiveSoloMatch(eligibleMatch) ? "checking" : "ready");
          dispatch({
            activeMatch: eligibleMatch,
            expectedMatchId: currentMatchId,
            type: "REVALIDATE_ACTIVE_MATCH",
          });
        }
      } catch {
        if (verifyBeforeShowing && !controller.signal.aborted) setRecovery("error");
      } finally {
        if (inProgress && !controller.signal.aborted) {
          clearTimeout(nextCheck);
          nextCheck = setTimeout(revalidateWhenVisible, 3000);
        }
      }
    }

    function revalidateWhenVisible() {
      if (document.visibilityState === "visible") void revalidate();
    }

    function verifyOnReturn() {
      if (document.visibilityState !== "visible") return;
      // Once this match was verified, refresh it in place instead of blanking the lobby.
      void revalidate(currentMatchId !== null && recoveredMatchId.current !== currentMatchId);
    }

    function verifyNow() {
      if (document.visibilityState === "visible") void revalidate(currentMatchId !== null);
    }

    retryRecovery.current = verifyNow;
    if (currentMatchId && recoveredMatchId.current !== currentMatchId) verifyNow();
    else if (!currentMatchId || inProgress) revalidateWhenVisible();
    document.addEventListener("visibilitychange", verifyOnReturn);
    window.addEventListener("pageshow", verifyOnReturn);
    return () => {
      controller.abort();
      retryRecovery.current = null;
      clearTimeout(nextCheck);
      document.removeEventListener("visibilitychange", verifyOnReturn);
      window.removeEventListener("pageshow", verifyOnReturn);
    };
  }, [currentMatchId, inProgress, shouldRevalidate]);
  useSyncExternalStore(
    subscribeActiveMatch,
    () => null,
    () => null,
  );

  // Tick the server check-in window while the match is waiting.
  const isTicking =
    recovery === "ready" &&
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
      recoveredMatchId.current = null;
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
      // A late cancel would remove the ticket this new search is about to create.
      await pendingCancel.current;
      if (controller.signal.aborted) return;
      await streamJoinQueue({
        onCancelled: (message) => {
          dispatch({ message, type: "STREAM_CANCELLED" });
        },
        onMatched: (match) => {
          recoveredMatchId.current = match.matchId;
          setRecovery("ready");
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
      if (code === Code.FailedPrecondition) {
        const candidate = await fetchActiveMatchClient(controller.signal).catch(() => null);
        if (controller.signal.aborted) return;
        if (isActiveSoloMatch(candidate) && candidate.matchId !== settledMatchId.current) {
          const current = await fetchMatchByIdClient(candidate.matchId, controller.signal).catch(
            () => undefined,
          );
          if (controller.signal.aborted) return;
          if (current !== undefined && !isActiveSoloMatch(current)) {
            settledMatchId.current = candidate.matchId;
          }
          if (current && isActiveSoloMatch(current)) {
            recoveredMatchId.current = current.matchId;
            dispatch({ activeMatch: current, type: "HYDRATE_ACTIVE_MATCH" });
            return;
          }
        }
      }

      dispatch({
        errorCode: "connection",
        errorMessage: "Unable to connect to matchmaking right now. Please try again.",
        type: "STREAM_ERROR",
      });
    }
  }, [state.phase, state.activeMatch]);

  const cancelQueue = useCallback(async () => {
    abortRef.current?.abort();
    abortRef.current = null;
    dispatch({ message: "Search cancelled", type: "STREAM_CANCELLED" });
    // The server also releases the ticket when the aborted stream closes.
    pendingCancel.current = cancelMatchQueueClient("").catch(() => false);
    await pendingCancel.current;
  }, []);

  const waitingMatch =
    state.phase === "matched" &&
    state.activeMatch?.status === "PENDING_READY" &&
    recovery === "ready"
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
      if (controller.signal.aborted) return;
      if (outcome === "left" || outcome === "cancelled" || outcome === "completed") {
        settledMatchId.current = waitingMatchId;
      }
      if (outcome === "left") dispatch({ type: "OPPONENT_LEFT" });
      if (outcome === "started" || outcome === "cancelled" || outcome === "completed") {
        dispatch({
          activeMatch: outcome === "started" ? { ...match, status: "IN_PROGRESS" } : null,
          expectedMatchId: waitingMatchId,
          type: "REVALIDATE_ACTIVE_MATCH",
        });
      }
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
    recovery: currentMatchId ? recovery : "ready",
    resetToIdle,
    retryRecovery: () => retryRecovery.current?.(),
    startQueue,
    state,
  };
}
