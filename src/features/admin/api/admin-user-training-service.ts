"use server";

import { timestampDate } from "@bufbuild/protobuf/wkt";
import { Code, ConnectError, createClient, type Transport } from "@connectrpc/connect";

import { AdminWorkoutExecutionService } from "@/shared/api/gen/contracts/core/workout_execution/v1/service/workout_execution_service_pb";
import { ExerciseService } from "@/shared/api/gen/contracts/supporting/exercise/v1/service/exercise_service_pb";
import { createServerTransport } from "@/shared/api/server/transport";
import { getAuthenticatedSession, isAdminRole } from "@/shared/auth/session";

async function getAdminTrainingToken() {
  const { accessToken, role } = await getAuthenticatedSession();
  if (!accessToken) {
    throw new ConnectError("Authentication required", Code.Unauthenticated);
  }
  if (!isAdminRole(role)) {
    throw new ConnectError("Administrator access required", Code.PermissionDenied);
  }
  return accessToken;
}

async function getAdminUserTrainingTransport(userId: string) {
  const accessToken = await getAdminTrainingToken();
  if (typeof userId !== "string" || !userId.trim()) {
    throw new ConnectError("User ID is required", Code.InvalidArgument);
  }
  return createServerTransport(accessToken);
}

export async function fetchAdminUserWorkoutHistory(userId: string, offset: number) {
  const transport = await getAdminUserTrainingTransport(userId);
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
  const transport = await getAdminUserTrainingTransport(userId);
  const workouts = createClient(AdminWorkoutExecutionService, transport);
  const { records } = await workouts.adminGetPersonalRecords({ userId, exerciseIds: [] });
  const exerciseNames = await readExerciseNames(
    transport,
    records.map((record) => record.exerciseId),
  );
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

export async function fetchAdminTrainingStats(rangeDays: number) {
  const accessToken = await getAdminTrainingToken();
  if (rangeDays !== 7 && rangeDays !== 30) {
    throw new ConnectError("Training statistics range must be 7 or 30 days", Code.InvalidArgument);
  }
  const transport = createServerTransport(accessToken);
  const workouts = createClient(AdminWorkoutExecutionService, transport);
  const stats = await workouts.adminGetTrainingStats({ rangeDays });
  try {
    const exerciseNames = await readExerciseNames(
      transport,
      stats.topExercises.map((exercise) => exercise.exerciseId),
    );
    return { stats, exerciseNames };
  } catch (error) {
    // Counts stay usable without names; the view reports the missing names.
    console.error("[fetchAdminTrainingStats] exercise name lookup failed:", error);
    return { stats, exerciseNames: null };
  }
}

// Matches the BatchGetExercises limit in the exercise service.
const exerciseBatchLimit = 100;

// Unknown IDs are absent from the map; RPC failures propagate.
async function readExerciseNames(transport: Transport, ids: readonly string[]) {
  const exercises = createClient(ExerciseService, transport);
  const exerciseIds = [...new Set(ids)];
  const exerciseNames = new Map<string, string>();

  for (let start = 0; start < exerciseIds.length; start += exerciseBatchLimit) {
    const response = await exercises.batchGetExercises({
      ids: exerciseIds.slice(start, start + exerciseBatchLimit),
    });
    for (const exercise of response.exercises) {
      if (exercise.name) {
        exerciseNames.set(exercise.id, exercise.name);
      }
    }
  }

  return exerciseNames;
}
