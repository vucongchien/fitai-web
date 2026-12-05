import "server-only";
import { createClient, type Transport } from "@connectrpc/connect";

import { WorkoutExecutionService } from "@/shared/api/gen/contracts/core/workout_execution/v1/service/workout_execution_service_pb";
import { ExerciseService } from "@/shared/api/gen/contracts/supporting/exercise/v1/service/exercise_service_pb";

import { mapTrainingInsights, type TrainingInsights } from "./training-insights";

// Matches the BatchGetExercises limit in the exercise service.
const exerciseBatchLimit = 100;

async function readExerciseNames(transport: Transport, ids: readonly string[]) {
  const exercises = createClient(ExerciseService, transport);
  const exerciseIds = [...new Set(ids)];
  const names = new Map<string, string>();
  for (let start = 0; start < exerciseIds.length; start += exerciseBatchLimit) {
    const response = await exercises.batchGetExercises({
      ids: exerciseIds.slice(start, start + exerciseBatchLimit),
    });
    for (const exercise of response.exercises) {
      if (exercise.name) {
        names.set(exercise.id, exercise.name);
      }
    }
  }
  return names;
}

/** Strength names are looked up only for the lifts the response trends. */
export async function readTrainingInsights(
  transport: Transport,
  weeks: number,
  experienceLevel: Promise<string | undefined>,
): Promise<TrainingInsights> {
  const workoutClient = createClient(WorkoutExecutionService, transport);
  let progress;
  try {
    progress = await workoutClient.getTrainingProgress({ weeks });
  } catch (error) {
    console.error("[readTrainingInsights] training progress failed:", error);
    return { status: "unavailable" };
  }
  let names = new Map<string, string>();
  try {
    names = await readExerciseNames(
      transport,
      progress.strength.map((trend) => trend.exerciseId),
    );
  } catch (error) {
    // Strength trends stay usable without names.
    console.error("[readTrainingInsights] exercise name lookup failed:", error);
  }
  return mapTrainingInsights(progress, names, await experienceLevel);
}
