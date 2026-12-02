import { Code, ConnectError } from "@connectrpc/connect";
import type {
  CreateAdhocSessionPlanRequest,
  CreateAdhocSessionPlanResponse,
} from "@fitai/contracts/contracts/core/coaching/v1/message/coaching_messages_pb";
import {
  ExerciseMeasurementType,
  type ExerciseInfo,
} from "@fitai/contracts/contracts/supporting/exercise/v1/message/exercise_messages_pb";

export function adhocRequest(
  exercises: readonly ExerciseInfo[],
): Pick<CreateAdhocSessionPlanRequest, "exerciseIds"> {
  if (!exercises.length) throw new Error("Choose at least one exercise.");
  if (
    exercises.some(
      (exercise) =>
        !exercise.id ||
        ![ExerciseMeasurementType.REPS, ExerciseMeasurementType.DURATION].includes(
          exercise.measurementType,
        ),
    )
  )
    throw new Error("Choose exercises that support repetitions or duration.");
  return { exerciseIds: [...new Set(exercises.map((exercise) => exercise.id))] };
}
export function confirmedAdhocPlan(
  response: CreateAdhocSessionPlanResponse,
  userId: string | undefined,
) {
  const plan = response.sessionPlan;
  if (
    !userId ||
    !plan?.sessionPlanId ||
    plan.userId !== userId ||
    !plan.prescription?.mainExercises.length
  )
    throw new ConnectError(
      "The created workout could not be confirmed. Check your plans before creating another one.",
      Code.Unknown,
    );
  return plan;
}
