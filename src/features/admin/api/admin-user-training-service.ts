"use server";

import { timestampDate } from "@bufbuild/protobuf/wkt";
import { Code, ConnectError, createClient } from "@connectrpc/connect";

import { AdminWorkoutExecutionService } from "@/shared/api/gen/contracts/core/workout_execution/v1/service/workout_execution_service_pb";
import { ExerciseService } from "@/shared/api/gen/contracts/supporting/exercise/v1/service/exercise_service_pb";
import { createServerTransport } from "@/shared/api/server/transport";
import { getAuthenticatedSession, isAdminRole } from "@/shared/auth/session";

async function getAdminTrainingTransport(userId: string) {
  const { accessToken, role } = await getAuthenticatedSession();
  if (!accessToken) {
    throw new ConnectError("Authentication required", Code.Unauthenticated);
  }
  if (!isAdminRole(role)) {
    throw new ConnectError("Administrator access required", Code.PermissionDenied);
  }
  if (typeof userId !== "string" || !userId.trim()) {
    throw new ConnectError("User ID is required", Code.InvalidArgument);
  }
  return createServerTransport(accessToken);
}

export async function fetchAdminUserWorkoutHistory(userId: string, offset: number) {
  const transport = await getAdminTrainingTransport(userId);
  if (!Number.isInteger(offset) || offset < 0 || offset > 2_147_483_647) {
    throw new ConnectError("Invalid workout history offset", Code.InvalidArgument);
  }

  const workouts = createClient(AdminWorkoutExecutionService, transport);
  const limit = 20;
  const { sessions } = await workouts.adminGetWorkoutHistory({ userId, limit, offset });
  return {
    sessions,
    nextOffset: sessions.length === limit ? offset + sessions.length : undefined,
  };
}

export async function fetchAdminUserPersonalRecords(userId: string) {
  const transport = await getAdminTrainingTransport(userId);
  const workouts = createClient(AdminWorkoutExecutionService, transport);
  const { records } = await workouts.adminGetPersonalRecords({ userId, exerciseIds: [] });
  const exercises = createClient(ExerciseService, transport);
  const exerciseIds = [...new Set(records.map((record) => record.exerciseId))];
  const exerciseNames = new Map<string, string>();

  for (let start = 0; start < exerciseIds.length; start += 8) {
    const batch = exerciseIds.slice(start, start + 8);
    const results = await Promise.allSettled(batch.map((id) => exercises.getExercise({ id })));
    results.forEach((result, index) => {
      if (result.status === "fulfilled" && result.value.exercise?.name) {
        exerciseNames.set(batch[index], result.value.exercise.name);
      }
    });
  }

  return records
    .map((record) => ({
      record,
      exerciseName: exerciseNames.get(record.exerciseId) ?? record.exerciseId,
      achievedAt: record.achievedAt ? timestampDate(record.achievedAt).getTime() : null,
    }))
    .toSorted(
      (a, b) =>
        (b.achievedAt ?? Number.MIN_SAFE_INTEGER) - (a.achievedAt ?? Number.MIN_SAFE_INTEGER),
    );
}
