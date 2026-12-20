import { act, cleanup, fireEvent, screen } from "@testing-library/react";
import { StrictMode } from "react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

import { EMPTY_TELEMETRY } from "@/features/workout/domain/motion-engine";
import type { LiveSessionPlan } from "@/features/workout/model/live-session.types";
import type { MotionEngineOptions } from "@/features/workout/model/use-motion-engine";
import { LiveWorkout } from "@/features/workout/ui/live/live-workout";
import type { LiveWorkoutModalsProps } from "@/features/workout/ui/live/live-workout-modals";

import { renderWithIntl } from "../support/intl";

const exercise = {
  exerciseId: "squat",
  durationSeconds: 0,
  targetReps: 6,
  targetWeightKg: 0,
  isWeighted: false,
  hasAiSupported: true,
  phase: "main",
  name: "Squat",
};
const plan = {
  motionSpecs: { squat: { exerciseId: "squat", cues: [] } },
} as unknown as LiveSessionPlan;
const session = {
  status: "working",
  step: { setNumber: 1, exercise },
  nextStep: {},
  loggedSets: [],
  setTotal: 0,
  setLeft: 0,
  setPaused: false,
  elapsedSec: 1,
  actions: { saveSet: vi.fn(), pauseSet: vi.fn(), resumeSet: vi.fn() },
};
const motion = {
  repCount: 0,
  updateConfig: vi.fn(),
  prepare: vi.fn(async () => "worker"),
  startSet: vi.fn(),
  stopCalibration: vi.fn(),
  dispose: vi.fn(),
  stopSet: vi.fn(async () => ({
    ...EMPTY_TELEMETRY,
    countedReps: motion.repCount,
    formScore: 0,
    validFrameRatio: 0.9,
  })),
};
const camera = {
  state: "ready",
  videoRef: { current: null },
  start: vi.fn(async () => true),
  stop: vi.fn(),
};
const handlers: MotionEngineOptions = {};
vi.mock("@tanstack/react-query", () => ({ useQuery: () => ({}) }));
vi.mock("next/navigation", () => ({ useRouter: () => ({}) }));
vi.mock("@/features/workout/server/workout-actions", () => ({}));
vi.mock("@/features/workout/domain/motion-asset-loader", () => ({
  preloadMotionAssets: async () => {},
}));
vi.mock("@/features/workout/domain/audio-cues", () => ({
  getLifecycleAudioUrl: vi.fn(),
  playPrerecordedAudio: vi.fn(),
}));
vi.mock("@/features/workout/model/use-live-session", () => ({ useLiveSession: () => session }));
vi.mock("@/features/workout/model/use-camera-stream", () => ({ useCameraStream: () => camera }));
vi.mock("@/features/workout/model/use-motion-engine", () => ({
  useMotionEngine: (options: MotionEngineOptions) => {
    Object.assign(handlers, options);
    return motion;
  },
}));
vi.mock("@/features/workout/model/use-audio-coach", () => ({
  useAudioCoach: () => ({ stopCues: vi.fn(), stopAll: vi.fn() }),
}));
vi.mock("@/shared/lib/use-wake-lock", () => ({ useWakeLock: vi.fn() }));
vi.mock("@/shared/lib/use-fullscreen-scope", () => ({ useFullscreenScope: () => ({}) }));
vi.mock("@/shared/ui/toast", () => ({ toast: { success: vi.fn(), info: vi.fn() } }));
vi.mock("@/features/workout/ui/live/active-exercise-screen", () => ({
  ActiveExerciseScreen: ({ onDone }: { onDone: () => void }) => (
    <button onClick={onDone}>Done</button>
  ),
}));
vi.mock("@/features/workout/ui/live/live-workout-modals", () => ({
  LiveWorkoutModals: (props: LiveWorkoutModalsProps) =>
    props.confirmSetOpen ? (
      <button onClick={() => props.onConfirmSet({ actualReps: props.aiCountedReps, weightKg: 12 })}>
        Save {props.aiCountedReps}
      </button>
    ) : null,
}));

beforeEach(() => {
  vi.useFakeTimers();
  vi.clearAllMocks();
  motion.repCount = 0;
  exercise.hasAiSupported = true;
  exercise.isWeighted = false;
  exercise.durationSeconds = 0;
  session.setPaused = false;
  session.setTotal = 0;
  session.setLeft = 0;
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

it("reopens the camera after Strict Mode cleanup and prepares only the active stream", async () => {
  camera.start.mockResolvedValueOnce(false);
  await act(async () => {
    renderWithIntl(
      <StrictMode>
        <LiveWorkout plan={plan} />
      </StrictMode>,
      { reactStrictMode: true },
    );
  });
  expect(camera.start).toHaveBeenCalledTimes(2);
  expect(motion.prepare).toHaveBeenCalledOnce();
  expect(motion.startSet).toHaveBeenCalledOnce();
});

it("reschedules completion on an extra rep and saves exactly once", async () => {
  const { rerender } = renderWithIntl(<LiveWorkout plan={plan} />);
  motion.repCount = 6;
  rerender(<LiveWorkout plan={plan} />);
  await act(() => vi.advanceTimersByTimeAsync(2500));
  motion.repCount = 7;
  rerender(<LiveWorkout plan={plan} />);
  await act(() => vi.advanceTimersByTimeAsync(1000));
  expect(session.actions.saveSet).not.toHaveBeenCalled();
  await act(() => vi.advanceTimersByTimeAsync(2000));
  expect(session.actions.saveSet).toHaveBeenCalledExactlyOnceWith(
    expect.objectContaining({ actualReps: 7, formScore: 0 }),
  );
});

it("waits for verified hold seconds even after the clock has expired", async () => {
  exercise.durationSeconds = 15;
  session.setTotal = 15;
  const { rerender } = renderWithIntl(<LiveWorkout plan={plan} />);
  motion.repCount = 12;
  rerender(<LiveWorkout plan={plan} />);
  expect(motion.stopSet).not.toHaveBeenCalled();
  motion.repCount = 15;
  await act(async () => rerender(<LiveWorkout plan={plan} />));
  expect(session.actions.saveSet).toHaveBeenCalledExactlyOnceWith(
    expect.objectContaining({ actualReps: 15 }),
  );
});

it("cancels a pending auto-save if the user pauses to confirm manually", async () => {
  const { rerender } = renderWithIntl(<LiveWorkout plan={plan} />);
  motion.repCount = 6;
  rerender(<LiveWorkout plan={plan} />);
  session.setPaused = true;
  rerender(<LiveWorkout plan={plan} />);
  await act(() => vi.advanceTimersByTimeAsync(3100));
  expect(session.actions.saveSet).not.toHaveBeenCalled();
  expect(motion.stopSet).not.toHaveBeenCalled();
});

it("waits for the actual weight at target", async () => {
  exercise.isWeighted = true;
  const { rerender } = renderWithIntl(<LiveWorkout plan={plan} />);
  motion.repCount = 6;
  rerender(<LiveWorkout plan={plan} />);
  await act(() => vi.advanceTimersByTimeAsync(3000));
  expect(session.actions.saveSet).not.toHaveBeenCalled();
  await act(async () => {
    fireEvent.click(screen.getByText("Save 6"));
  });
  expect(session.actions.saveSet).toHaveBeenCalledExactlyOnceWith(
    expect.objectContaining({ weightKg: 12, actualReps: 6 }),
  );
});

it("keeps the already measured count and score when tracking stops", async () => {
  const { rerender } = renderWithIntl(<LiveWorkout plan={plan} />);
  motion.repCount = 4;
  rerender(<LiveWorkout plan={plan} />);
  act(() => handlers.onFallback?.("low-light"));
  motion.repCount = 0;
  fireEvent.click(screen.getByText("Done"));
  await act(async () => {
    fireEvent.click(screen.getByText("Save 4"));
  });
  expect(motion.stopSet).toHaveBeenCalledOnce();
  expect(session.actions.saveSet).toHaveBeenCalledExactlyOnceWith(
    expect.objectContaining({ actualReps: 4, formScore: 0 }),
  );
});

it("finishes a timed manual set from the clock without opening the camera", async () => {
  exercise.hasAiSupported = false;
  exercise.durationSeconds = 20;
  session.setTotal = 20;
  session.setLeft = 1;
  const { rerender } = renderWithIntl(<LiveWorkout plan={plan} />);
  expect(session.actions.saveSet).not.toHaveBeenCalled();
  session.setLeft = 0;
  await act(async () => rerender(<LiveWorkout plan={plan} />));
  expect(session.actions.saveSet).toHaveBeenCalledExactlyOnceWith(
    expect.objectContaining({ actualReps: 20, formScore: null, source: "manual" }),
  );
  expect(camera.start).not.toHaveBeenCalled();
});

it("does not log wall time as a verified hold when the camera drops before any valid frame", async () => {
  exercise.durationSeconds = 15;
  session.setTotal = 15;
  const { rerender } = renderWithIntl(<LiveWorkout plan={plan} />);
  await act(async () => {
    handlers.onFallback?.("low-light");
  });
  rerender(<LiveWorkout plan={plan} />);
  expect(session.actions.saveSet).not.toHaveBeenCalled();
});
