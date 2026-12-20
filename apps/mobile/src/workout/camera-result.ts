import { create } from "@bufbuild/protobuf";
import {
  LogWorkoutSetRequestSchema,
  RepLogSchema,
  type LogWorkoutSetRequest,
} from "@fitai/contracts/contracts/core/workout_execution/v1/message/workout_execution_messages_pb";
import type { EdgeRefereeSession } from "@fitai/motion/edge-referee";

export function isCameraDraft(set: LogWorkoutSetRequest) {
  return set.formScore !== undefined || set.reps.length > 0 || Boolean(set.cameraAngle);
}

export function trackedRequest(
  current: {
    referee: EdgeRefereeSession;
    frames: number;
    valid: number;
    base: LogWorkoutSetRequest;
  },
  timed: boolean,
) {
  const telemetry = current.referee.buildSetTelemetry(current.valid / Math.max(1, current.frames));
  if (
    !Number.isInteger(telemetry.countedReps) ||
    telemetry.countedReps < 1 ||
    (telemetry.formScore != null && !Number.isFinite(telemetry.formScore))
  )
    throw new Error("Complete a valid movement before saving this result.");
  return create(LogWorkoutSetRequestSchema, {
    ...current.base,
    actualReps: telemetry.countedReps,
    cameraAngle: current.referee.getRule().recommendedCameraAngle,
    formScore: telemetry.formScore ?? undefined,
    reps: timed ? [] : telemetry.reps.map((rep) => create(RepLogSchema, rep)),
  });
}
