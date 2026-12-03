import { timestampDate, type Timestamp } from "@bufbuild/protobuf/wkt";
import type {
  GetWorkoutSessionDetailResponse,
  PersonalRecord,
  WorkoutSessionSummary,
} from "@fitai/contracts/contracts/core/workout_execution/v1/message/workout_execution_messages_pb";

export function timestampMillis(timestamp?: Timestamp) {
  return timestamp ? timestampDate(timestamp).getTime() : NaN;
}

export function sessionDuration(startedAt?: Timestamp, endedAt?: Timestamp) {
  const duration = timestampMillis(endedAt) - timestampMillis(startedAt);
  if (Number.isFinite(duration) && duration >= 0) return Math.max(1, Math.round(duration / 60_000));
}

export function previousWorkouts(
  sessions: WorkoutSessionSummary[],
  workout: Pick<GetWorkoutSessionDetailResponse, "sessionId" | "startedAt">,
) {
  const start = timestampMillis(workout.startedAt);
  return sessions.filter(
    (item) => item.sessionId !== workout.sessionId && timestampMillis(item.date) < start,
  );
}

export function volumeComparison(volume: number, previous: WorkoutSessionSummary[]) {
  const weights = previous
    .slice(0, 10)
    .map(({ totalVolume }) => totalVolume)
    .filter((weight) => weight > 0);
  if (volume <= 0 || weights.length === 0) return;
  const average = Math.round(weights.reduce((sum, weight) => sum + weight, 0) / weights.length);
  if (average <= 0) return;
  const difference = Math.round((volume / average - 1) * 100);
  if (Math.abs(difference) <= 5) return "Right in line with your recent average.";
  return `${Math.abs(difference)}% ${difference > 0 ? "more" : "less"} volume than your recent average.`;
}

export function recordsFromWorkout(
  records: PersonalRecord[],
  workout: GetWorkoutSessionDetailResponse,
) {
  if (workout.status !== "COMPLETED" || !workout.endedAt) return [];
  const ended = timestampMillis(workout.endedAt);
  return records.filter(
    (record) =>
      timestampMillis(record.achievedAt) === ended &&
      workout.sets.some(
        (set) =>
          set.exerciseId === record.exerciseId &&
          set.actualReps === record.reps &&
          set.weight === record.weight,
      ),
  );
}
