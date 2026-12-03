import { create } from "@bufbuild/protobuf";
import { timestampFromDate } from "@bufbuild/protobuf/wkt";
import { expect, it } from "vitest";

import {
  previousWorkouts,
  recordsFromWorkout,
  sessionDuration,
  volumeComparison,
} from "../../apps/mobile/src/workout/session-result";
import {
  GetWorkoutSessionDetailResponseSchema,
  PersonalRecordSchema,
  WorkoutSessionSummarySchema,
} from "../../src/shared/api/gen/contracts/core/workout_execution/v1/message/workout_execution_messages_pb";

const at = (hour: number) => timestampFromDate(new Date(Date.UTC(2026, 11, 2, hour)));

it("uses actual server times and compares only with earlier workouts", () => {
  const detail = create(GetWorkoutSessionDetailResponseSchema, {
    sessionId: "current",
    startedAt: at(12),
    endedAt: at(13),
    totalVolume: 120,
  });
  const sessions = [
    create(WorkoutSessionSummarySchema, { sessionId: "later", date: at(15), totalVolume: 500 }),
    create(WorkoutSessionSummarySchema, { sessionId: "current", date: at(12), totalVolume: 120 }),
    create(WorkoutSessionSummarySchema, { sessionId: "previous", date: at(10), totalVolume: 100 }),
    create(WorkoutSessionSummarySchema, { sessionId: "bodyweight", date: at(8), totalVolume: 0 }),
  ];
  expect(sessionDuration(detail.startedAt, detail.endedAt)).toBe(60);
  expect(sessionDuration(detail.startedAt, undefined)).toBeUndefined();
  expect(volumeComparison(detail.totalVolume, previousWorkouts(sessions, detail))).toBe(
    "20% more volume than your recent average.",
  );
});

it("announces only records the server associates with a set in this completed session", () => {
  const detail = create(GetWorkoutSessionDetailResponseSchema, {
    status: "COMPLETED",
    endedAt: at(13),
    sets: [{ exerciseId: "squat", weight: 50, actualReps: 8 }],
  });
  const record = create(PersonalRecordSchema, {
    exerciseId: "squat",
    weight: 50,
    reps: 8,
    achievedAt: at(13),
  });
  expect(
    recordsFromWorkout(
      [record, { ...record, weight: 60 }, { ...record, achievedAt: at(12) }],
      detail,
    ),
  ).toEqual([record]);
  expect(recordsFromWorkout([record], { ...detail, status: "ABORTED" })).toEqual([]);
});
