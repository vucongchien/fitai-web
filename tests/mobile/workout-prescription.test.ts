// @vitest-environment node
import { create } from "@bufbuild/protobuf";
import { expect, it } from "vitest";

import {
  containsSet,
  measuredIn,
  prescribedExercises,
  workoutProgress,
} from "../../apps/mobile/src/workout/prescription";
import { WorkoutPrescriptionSchema } from "../../src/shared/api/gen/contracts/core/coaching/v1/message/coaching_messages_pb";
import { WorkoutSetDetailSchema } from "../../src/shared/api/gen/contracts/core/workout_execution/v1/message/workout_execution_messages_pb";

it("allocates separate sets to repeated exercises and fills gaps before recommending the next phase", () => {
  const plan = create(WorkoutPrescriptionSchema, {
    warmUps: [{ exerciseId: "squat", targetSets: 2 }],
    mainExercises: [{ exerciseId: "squat", targetSets: 2 }],
    coolDowns: [{ exerciseId: "plank", targetSets: 1, durationSeconds: 30 }],
  });
  const set = (exerciseId: string, setNumber: number) =>
    create(WorkoutSetDetailSchema, { exerciseId, setNumber });
  const blocks = prescribedExercises(plan);
  const progress = workoutProgress(blocks, [
    set("squat", 2),
    set("squat", 2),
    set("squat", 3),
    set("squat", 6),
  ]);
  expect(progress.map(({ phase, next, completed }) => ({ phase, next, completed }))).toEqual([
    { phase: "Warm-up", next: 1, completed: 1 },
    { phase: "Main workout", next: 4, completed: 1 },
    { phase: "Cool-down", next: 1, completed: 0 },
  ]);
  expect(containsSet(progress[0], set("squat", 3))).toBe(false);
  expect(containsSet(progress[1], set("squat", 6))).toBe(true);
  expect(progress[0].extra).toBeUndefined();
  expect(progress[1].extra).toBe(7);
  const after = workoutProgress(blocks, [
    set("squat", 1),
    set("squat", 2),
    set("squat", 3),
    set("squat", 4),
  ]);
  expect(after.find((block) => block.next !== undefined)?.exercise.exerciseId).toBe("plank");
});

it("reads a set's unit from the plan line that owns it", () => {
  const plan = create(WorkoutPrescriptionSchema, {
    warmUps: [{ exerciseId: "plank", targetSets: 1, durationSeconds: 30 }],
    mainExercises: [
      { exerciseId: "plank", targetSets: 2, targetReps: 12 },
      { exerciseId: "squat", targetSets: 1, targetReps: 10 },
    ],
  });
  const set = (exerciseId: string, setNumber: number) =>
    create(WorkoutSetDetailSchema, { exerciseId, setNumber });
  const progress = workoutProgress(prescribedExercises(plan), []);
  expect(measuredIn(progress, set("plank", 1))).toBe("seconds");
  expect(measuredIn(progress, set("plank", 2))).toBe("reps");
  expect(measuredIn(progress, set("plank", 4))).toBe("reps");
  expect(measuredIn(progress, set("squat", 1))).toBe("reps");
  expect(measuredIn(progress, set("unknown", 1))).toBe("reps");
});
