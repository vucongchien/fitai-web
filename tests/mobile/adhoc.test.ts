import { create } from "@bufbuild/protobuf";
import { describe, expect, it } from "vitest";

import {
  adhocPrescription,
  adhocRequest,
  confirmedAdhocPlan,
} from "../../apps/mobile/src/workout/adhoc-model";
import { CreateAdhocSessionPlanResponseSchema } from "../../src/shared/api/gen/contracts/core/coaching/v1/message/coaching_messages_pb";
import {
  ExerciseInfoSchema,
  ExerciseMeasurementType,
} from "../../src/shared/api/gen/contracts/supporting/exercise/v1/message/exercise_messages_pb";

describe("manual workout builder", () => {
  it("preserves selected order and removes duplicate exercise IDs", () => {
    const a = create(ExerciseInfoSchema, {
      id: "a",
      measurementType: ExerciseMeasurementType.REPS,
    });
    const b = create(ExerciseInfoSchema, {
      id: "b",
      measurementType: ExerciseMeasurementType.REPS,
    });
    expect(adhocRequest([b, a, b])).toEqual({ exerciseIds: ["b", "a"] });
  });
  it("rejects empty selections and accepts timed exercises", () => {
    expect(() => adhocRequest([])).toThrow();
    expect(
      adhocRequest([
        create(ExerciseInfoSchema, {
          id: "hold",
          measurementType: ExerciseMeasurementType.DURATION,
        }),
      ]),
    ).toEqual({ exerciseIds: ["hold"] });
  });
  it("requires the created plan to belong to the active account", () => {
    const owned = create(CreateAdhocSessionPlanResponseSchema, {
      sessionPlan: {
        userId: "athlete",
        sessionPlanId: "plan",
        prescription: { mainExercises: [{ exerciseId: "a" }] },
      },
    });
    expect(confirmedAdhocPlan(owned, "athlete").sessionPlanId).toBe("plan");
    expect(() => confirmedAdhocPlan(owned, "other")).toThrow();
    expect(() =>
      confirmedAdhocPlan(create(CreateAdhocSessionPlanResponseSchema), "athlete"),
    ).toThrow();
  });
  it("keeps the edited order and does not mix reps with duration", () => {
    const reps = create(ExerciseInfoSchema, {
      id: "squat",
      measurementType: ExerciseMeasurementType.REPS,
    });
    const hold = create(ExerciseInfoSchema, {
      id: "hold",
      measurementType: ExerciseMeasurementType.DURATION,
    });
    expect(
      adhocPrescription([hold, reps], {
        hold: { sets: "2", seconds: "90", rest: "15" },
        squat: { reps: "8", weight: "22,5" },
      }),
    ).toMatchObject({
      prescription: {
        mainExercises: [
          { exerciseId: "hold", targetSets: 2, durationSeconds: 90, targetReps: 0, restSetSec: 15 },
          { exerciseId: "squat", durationSeconds: 0, targetReps: 8, targetWeight: 22.5 },
        ],
      },
    });
    expect(() => adhocPrescription([hold], { hold: { sets: "1.5" } })).toThrow();
  });
});
