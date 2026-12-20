import { renderHook } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { EMPTY_TELEMETRY } from "@/features/workout/domain/motion-engine";
import type { SetTelemetry } from "@/features/workout/domain/motion-engine";
import { useWorkoutSessionSync } from "@/features/workout/model/use-workout-session-sync";
import { logWorkoutSet } from "@/features/workout/server/workout-actions";

vi.mock("next/navigation", () => ({ useRouter: () => ({}) }));
vi.mock("@/shared/ui/toast", () => ({ toast: { success: vi.fn() } }));
vi.mock("@/features/workout/server/workout-actions", () => ({
  logWorkoutSet: vi.fn(async () => ({ setLogId: "saved" })),
}));

function renderSet(durationSeconds: number, camera?: Partial<SetTelemetry>) {
  const saveSet = vi.fn();
  const input = {
    audio: { stopCues: vi.fn() },
    camera: { state: camera ? "ready" : "idle" },
    cameraBranch: Boolean(camera),
    elapsedSecRef: { current: 0 },
    exercise: {
      exerciseId: "squat",
      phase: "main",
      targetReps: 12,
      targetWeightKg: 0,
      durationSeconds,
    },
    motion: { repCount: 0, stopSet: async () => ({ ...EMPTY_TELEMETRY, ...camera }) },
    plan: { sessionId: "s1" },
    playCueByCode: vi.fn(),
    session: { step: { setNumber: 1 }, actions: { saveSet, markSetSynced: vi.fn() } },
    spec: null,
  } as unknown as Parameters<typeof useWorkoutSessionSync>[0];
  const { result } = renderHook(() => useWorkoutSessionSync(input));
  return { finishSet: result.current.finishSet, saveSet };
}

describe("Workout set measurements", () => {
  beforeEach(() => vi.clearAllMocks());

  it.each([0, 60])("does not log a missing result for duration %i", async (duration) => {
    const { finishSet, saveSet } = renderSet(duration);
    await finishSet(false);
    expect(saveSet).not.toHaveBeenCalled();
    expect(logWorkoutSet).not.toHaveBeenCalled();
  });

  it("keeps entered seconds and does not infer a score from missing tracking", async () => {
    const { finishSet } = renderSet(60, { formScore: null });
    await finishSet(false, { actualSeconds: 17 });
    expect(logWorkoutSet).toHaveBeenCalledWith(
      "s1",
      expect.objectContaining({
        actualReps: 17,
        targetReps: 60,
        formScore: null,
        rpe: null,
      }),
    );
  });

  it("sends a measured zero score and the camera count", async () => {
    const { finishSet } = renderSet(0, { countedReps: 7, formScore: 0 });
    await finishSet(true);
    expect(logWorkoutSet).toHaveBeenCalledWith(
      "s1",
      expect.objectContaining({
        actualReps: 7,
        targetReps: 12,
        formScore: 0,
        rpe: null,
      }),
    );
  });
});
