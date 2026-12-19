"use client";

import { useCallback, useMemo, useReducer, useRef, useSyncExternalStore } from "react";

const subscribeOnline = (callback: () => void) => {
  if (typeof window === "undefined") return () => {};
  window.addEventListener("online", callback);
  window.addEventListener("offline", callback);
  return () => {
    window.removeEventListener("online", callback);
    window.removeEventListener("offline", callback);
  };
};
const getOnlineSnapshot = () => (typeof navigator === "undefined" ? true : navigator.onLine);
const getOnlineServerSnapshot = () => true;

import {
  buildTimeline,
  progressRatio,
  restSecondsAfter,
  stepIndexAfterExercise,
  stepIndexAfterPhase,
} from "@/features/workout/domain/session-flow";
import type { SessionStep } from "@/features/workout/domain/session-flow";
import { durationState } from "@/features/workout/domain/session-guards";
import type { DurationState } from "@/features/workout/domain/session-guards";
import type {
  LiveSessionPlan,
  SessionPhase,
  SetLogDraft,
  SetSource,
} from "@/features/workout/model/live-session.types";
import { elapsedSeconds, secondsLeft, useTicker } from "@/features/workout/model/use-session-timer";
import { logWorkoutSet } from "@/features/workout/server/workout-actions";

export type LiveStatus = "phase-intro" | "ready" | "working" | "reviewing" | "resting" | "complete";

/** Auto-filled numbers handed to the review sheet. */
export interface SetReview {
  source: SetSource;
  reps: number;
  weightKg: number;
  formScore: number | null;
  repLogs: SetLogDraft["reps"];
  validFrameRatio: number | null;
  cameraAngle: string;
}

interface State {
  status: LiveStatus;
  /** Index into the timeline. While resting it already points at the next step. */
  stepIndex: number;
  startedAt: number;
  setEndsAt: number | null;
  setPausedAt: number | null;
  /** Full length of the set currently running, so the ring has a denominator. */
  setTotalSec: number;
  restEndsAt: number | null;
  /** Full length of the rest currently running, so the ring has a denominator. */
  restTotalSec: number;
  loggedSets: SetLogDraft[];
  skippedPhases: SessionPhase[];
  /** Phases whose intro card has been dismissed, so it shows once. */
  introSeen: SessionPhase[];
  review: SetReview | null;
}

type Action =
  | { type: "restore"; state: Partial<State> }
  | { type: "begin-phase" }
  | { type: "skip-phase" }
  | { type: "skip-exercise" }
  | { type: "start-set"; durationSeconds: number }
  | { type: "add-set-time"; seconds: number }
  | { type: "pause-set"; now: number }
  | { type: "resume-set"; now: number }
  | { type: "finish-set"; review: SetReview }
  | { type: "cancel-review" }
  | { type: "save-set"; set: SetLogDraft; restSeconds: number }
  | { type: "end-rest" }
  | { type: "add-rest"; seconds: number }
  | { type: "mark-synced"; setNumbers: { exerciseId: string; setNumber: number }[] }
  | { type: "complete" };

interface Context {
  timeline: SessionStep[];
}

function arriveAt(state: State, timeline: SessionStep[], index: number): State {
  const step = timeline[index];
  if (!step) {
    return {
      ...state,
      status: "complete",
      stepIndex: index,
      restEndsAt: null,
      setEndsAt: null,
      setPausedAt: null,
      review: null,
    };
  }
  return {
    ...state,
    status: "ready",
    stepIndex: index,
    restEndsAt: null,
    setEndsAt: null,
    setPausedAt: null,
    review: null,
  };
}

function reducer(state: State, action: Action, context: Context): State {
  const { timeline } = context;
  const step = timeline[state.stepIndex];

  switch (action.type) {
    case "restore": {
      return { ...state, ...action.state };
    }

    case "begin-phase": {
      if (!step) {
        return state;
      }
      const introSeen = state.introSeen.includes(step.phase)
        ? state.introSeen
        : [...state.introSeen, step.phase];
      return { ...state, introSeen, status: "ready" };
    }

    case "skip-phase": {
      if (!step) {
        return state;
      }
      const skippedPhases = state.skippedPhases.includes(step.phase)
        ? state.skippedPhases
        : [...state.skippedPhases, step.phase];
      const introSeen = state.introSeen.includes(step.phase)
        ? state.introSeen
        : [...state.introSeen, step.phase];
      return arriveAt(
        { ...state, skippedPhases, introSeen },
        timeline,
        stepIndexAfterPhase(timeline, step.phase),
      );
    }

    case "skip-exercise": {
      return arriveAt(state, timeline, stepIndexAfterExercise(timeline, state.stepIndex));
    }

    case "start-set": {
      return {
        ...state,
        status: "working",
        setEndsAt: action.durationSeconds > 0 ? Date.now() + action.durationSeconds * 1000 : null,
        setPausedAt: null,
        setTotalSec: action.durationSeconds,
      };
    }

    case "pause-set": {
      if (state.status !== "working" || state.setPausedAt !== null) return state;
      return { ...state, setPausedAt: action.now };
    }

    case "resume-set": {
      if (state.setPausedAt === null) return state;
      const pausedMs = action.now - state.setPausedAt;
      return {
        ...state,
        setPausedAt: null,
        setEndsAt: state.setEndsAt === null ? null : state.setEndsAt + pausedMs,
      };
    }

    case "finish-set": {
      return {
        ...state,
        status: "reviewing",
        setEndsAt: null,
        setPausedAt: null,
        review: action.review,
      };
    }

    case "cancel-review": {
      return { ...state, status: "ready", review: null };
    }

    case "save-set": {
      const loggedSets = [...state.loggedSets, action.set];
      const nextIndex = state.stepIndex + 1;
      const withSet = { ...state, loggedSets, review: null, setPausedAt: null };
      if (nextIndex < timeline.length && action.restSeconds > 0) {
        return {
          ...withSet,
          status: "resting",
          stepIndex: nextIndex,
          setEndsAt: null,
          restEndsAt: Date.now() + action.restSeconds * 1000,
          restTotalSec: action.restSeconds,
        };
      }
      return arriveAt(withSet, timeline, nextIndex);
    }

    case "end-rest": {
      return arriveAt(state, timeline, state.stepIndex);
    }

    case "add-rest": {
      return {
        ...state,
        restEndsAt: Math.max(state.restEndsAt ?? Date.now(), Date.now()) + action.seconds * 1000,
        restTotalSec: state.restTotalSec + action.seconds,
      };
    }

    case "add-set-time": {
      // Only meaningful for a timed hold; a rep-based set has no clock to extend.
      if (state.setEndsAt === null || state.setPausedAt !== null) {
        return state;
      }
      return {
        ...state,
        setEndsAt: Math.max(state.setEndsAt, Date.now()) + action.seconds * 1000,
        // The ring divides by this, so it has to grow with the clock or the arc
        // Would pin at full while the numerals kept ticking.
        setTotalSec: state.setTotalSec + action.seconds,
      };
    }

    case "mark-synced": {
      const keys = new Set(action.setNumbers.map((item) => `${item.exerciseId}#${item.setNumber}`));
      return {
        ...state,
        loggedSets: state.loggedSets.map((set) =>
          keys.has(`${set.exerciseId}#${set.setNumber}`) ? { ...set, synced: true } : set,
        ),
      };
    }

    case "complete": {
      return { ...state, status: "complete", restEndsAt: null, setEndsAt: null, setPausedAt: null };
    }

    default: {
      return state;
    }
  }
}

const DRAFT_VERSION = "v2";

function draftKey(sessionId: string): string {
  return `fitai-live-session-${DRAFT_VERSION}:${sessionId}`;
}

type PersistedDraft = Pick<
  State,
  "stepIndex" | "startedAt" | "loggedSets" | "skippedPhases" | "introSeen"
>;

function readDraft(sessionId: string): PersistedDraft | null {
  try {
    const raw = sessionStorage.getItem(draftKey(sessionId));
    if (!raw) {
      return null;
    }
    const parsed = JSON.parse(raw) as PersistedDraft;
    if (!Array.isArray(parsed.loggedSets)) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

export function useLiveSession(plan: LiveSessionPlan) {
  const timeline = useMemo(() => buildTimeline(plan), [plan]);

  const [state, dispatch] = useReducer(
    (current: State, action: Action) => reducer(current, action, { timeline }),
    undefined,
    (): State => {
      const draft = readDraft(plan.sessionId);
      if (draft && draft.stepIndex < timeline.length) {
        return {
          ...draft,
          status: "ready",
          setEndsAt: null,
          setPausedAt: null,
          setTotalSec: 0,
          restEndsAt: null,
          restTotalSec: 0,
          review: null,
        };
      }
      return {
        status: timeline.length === 0 ? "complete" : "ready",
        stepIndex: 0,
        startedAt: Date.now(),
        setEndsAt: null,
        setPausedAt: null,
        setTotalSec: 0,
        restEndsAt: null,
        restTotalSec: 0,
        loggedSets: [],
        skippedPhases: [],
        introSeen: [],
        review: null,
      };
    },
  );

  // Persist draft to sessionStorage
  const lastDraftRef = useRef<string>("");
  const currentDraftStr = JSON.stringify({
    introSeen: state.introSeen,
    loggedSets: state.loggedSets,
    skippedPhases: state.skippedPhases,
    startedAt: state.startedAt,
    stepIndex: state.stepIndex,
  });
  if (currentDraftStr !== lastDraftRef.current) {
    lastDraftRef.current = currentDraftStr;
    try {
      sessionStorage.setItem(draftKey(plan.sessionId), currentDraftStr);
    } catch {
      // A full or blocked storage must never break the workout.
    }
  }

  const clearDraft = useCallback(() => {
    try {
      sessionStorage.removeItem(draftKey(plan.sessionId));
    } catch {
      // Ignore
    }
  }, [plan.sessionId]);

  // --- clocks -------------------------------------------------------------
  const needsTick =
    state.status === "working" || state.status === "resting" || state.status === "ready";
  const now = useTicker(needsTick || state.status === "reviewing");
  const restLeft = secondsLeft(state.restEndsAt, now);
  const setLeft = secondsLeft(state.setEndsAt, state.setPausedAt ?? now);
  const elapsedSec = elapsedSeconds(state.startedAt, now);
  const elapsedMin = Math.floor(elapsedSec / 60);
  const duration: DurationState = durationState(elapsedMin);

  // Rest that runs out moves on by itself — the user should not have to tap to
  // Leave a finished countdown.
  if (state.status === "resting" && state.restEndsAt !== null && restLeft === 0) {
    dispatch({ type: "end-rest" });
  }

  // Persist sets locally before attempting to sync.
  const syncing = useRef(false);
  const pending = useMemo(() => state.loggedSets.filter((set) => !set.synced), [state.loggedSets]);

  const flush = useCallback(async () => {
    if (syncing.current || pending.length === 0) {
      return;
    }
    if (typeof navigator !== "undefined" && !navigator.onLine) {
      return;
    }
    syncing.current = true;
    try {
      for (const set of pending) {
        await logWorkoutSet(plan.sessionId, set);
      }
      dispatch({
        type: "mark-synced",
        setNumbers: pending.map((set) => ({
          exerciseId: set.exerciseId,
          setNumber: set.setNumber,
        })),
      });
    } catch {
      // Stay unsynced and retry on the next set or the next `online` event.
    } finally {
      syncing.current = false;
    }
  }, [pending, plan.sessionId]);

  const isOnline = useSyncExternalStore(
    subscribeOnline,
    getOnlineSnapshot,
    getOnlineServerSnapshot,
  );
  const prevOnlineRef = useRef(isOnline);
  if (isOnline && !prevOnlineRef.current) {
    prevOnlineRef.current = isOnline;
    void flush();
  } else if (!isOnline) {
    prevOnlineRef.current = false;
  }

  // --- actions ------------------------------------------------------------
  const step = timeline[state.stepIndex] ?? null;
  const nextStep = timeline[state.stepIndex + 1] ?? null;

  const beginPhase = useCallback(() => dispatch({ type: "begin-phase" }), []);
  const skipPhase = useCallback(() => dispatch({ type: "skip-phase" }), []);
  const skipExercise = useCallback(() => dispatch({ type: "skip-exercise" }), []);
  const startSet = useCallback(
    (durationSeconds: number) => dispatch({ type: "start-set", durationSeconds }),
    [],
  );
  const finishSet = useCallback(
    (review: SetReview) => dispatch({ type: "finish-set", review }),
    [],
  );
  const cancelReview = useCallback(() => dispatch({ type: "cancel-review" }), []);
  const pauseSet = useCallback(() => dispatch({ type: "pause-set", now: Date.now() }), []);
  const resumeSet = useCallback(() => dispatch({ type: "resume-set", now: Date.now() }), []);
  const endRest = useCallback(() => dispatch({ type: "end-rest" }), []);
  const addRest = useCallback((seconds: number) => dispatch({ type: "add-rest", seconds }), []);
  const addSetTime = useCallback(
    (seconds: number) => dispatch({ type: "add-set-time", seconds }),
    [],
  );
  const completeSession = useCallback(() => dispatch({ type: "complete" }), []);

  const upcomingRestSeconds = restSecondsAfter(timeline, state.stepIndex);
  const saveSet = useCallback(
    (set: Omit<SetLogDraft, "loggedAt" | "synced">) => {
      dispatch({
        type: "save-set",
        set: { ...set, loggedAt: Date.now(), synced: false },
        restSeconds: upcomingRestSeconds,
      });
    },
    [upcomingRestSeconds],
  );

  const markSetSynced = useCallback((exerciseId: string, setNumber: number) => {
    dispatch({
      type: "mark-synced",
      setNumbers: [{ exerciseId, setNumber }],
    });
  }, []);

  return {
    timeline,
    step,
    nextStep,
    upcomingRestSeconds,
    status: state.status,
    review: state.review,
    loggedSets: state.loggedSets,
    skippedPhases: state.skippedPhases,
    pendingSyncCount: pending.length,
    progress: progressRatio(state.loggedSets.length, timeline),
    restLeft,
    restTotal: state.restTotalSec,
    setLeft,
    setPaused: state.setPausedAt !== null,
    setTotal: state.setTotalSec,
    elapsedSec,
    elapsedMin,
    duration,
    startedAt: state.startedAt,
    actions: {
      beginPhase,
      skipPhase,
      skipExercise,
      startSet,
      finishSet,
      cancelReview,
      pauseSet,
      resumeSet,
      saveSet,
      markSetSynced,
      endRest,
      addRest,
      addSetTime,
      completeSession,
      clearDraft,
    },
  };
}

export type LiveSessionController = ReturnType<typeof useLiveSession>;
