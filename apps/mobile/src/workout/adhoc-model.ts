import type { MessageInitShape } from "@bufbuild/protobuf";
import { Code, ConnectError } from "@connectrpc/connect";
import type {
  CreateAdhocSessionPlanRequest,
  CreateAdhocSessionPlanRequestSchema,
  CreateAdhocSessionPlanResponse,
  PrescribedExercise,
  WorkoutPrescription,
} from "@fitai/contracts/contracts/core/coaching/v1/message/coaching_messages_pb";
import {
  ExerciseMeasurementType,
  type ExerciseInfo,
} from "@fitai/contracts/contracts/supporting/exercise/v1/message/exercise_messages_pb";

export const adhocFields = {
  sets: [1, 10],
  reps: [1, 50],
  seconds: [1, 1800],
  weight: [0, 300],
  rest: [0, 600],
  exerciseRest: [0, 600],
} as const;
export type AdhocField = keyof typeof adhocFields;
export type AdhocValues = Partial<Record<AdhocField, string>>;

export const adhocFieldLabels: Record<AdhocField, string> = {
  sets: "Sets",
  reps: "Reps per set",
  seconds: "Seconds per set",
  weight: "Weight (kg)",
  rest: "Rest between sets (seconds)",
  exerciseRest: "Rest before next exercise (seconds)",
};

export function prescriptionFields(timed: boolean): AdhocField[] {
  return ["sets", timed ? "seconds" : "reps", "weight", "rest"];
}

function readField(field: AdhocField, raw: string, exerciseName: string) {
  const [min, max] = adhocFields[field];
  const amount = Number(raw.replace(",", "."));
  if (
    !Number.isFinite(amount) ||
    (field !== "weight" && !Number.isInteger(amount)) ||
    amount < min ||
    amount > max
  )
    throw new Error(
      `${exerciseName}: ${adhocFieldLabels[field]} must be between ${min} and ${max}.`,
    );
  return amount;
}

export function moveExercise<T>(exercises: T[], index: number, direction: -1 | 1) {
  const destination = index + direction;
  if (destination < 0 || destination >= exercises.length) return exercises;
  const next = [...exercises];
  [next[index], next[destination]] = [next[destination], next[index]];
  return next;
}

export function adhocPrescription(
  exercises: readonly ExerciseInfo[],
  values: Readonly<Record<string, AdhocValues>>,
): MessageInitShape<typeof CreateAdhocSessionPlanRequestSchema> {
  const request = adhocRequest(exercises);
  if (!exercises.some((item) => Object.values(values[item.id] ?? {}).some((value) => value.trim())))
    return request;
  return {
    prescription: {
      mainExercises: [...new Map(exercises.map((item) => [item.id, item])).values()].map(
        (exercise) => {
          function read(field: AdhocField) {
            const raw = values[exercise.id]?.[field]?.trim();
            return raw ? readField(field, raw, exercise.name) : 0;
          }
          const timed = exercise.measurementType === ExerciseMeasurementType.DURATION;
          return {
            exerciseId: exercise.id,
            targetSets: read("sets"),
            durationSeconds: timed ? read("seconds") : 0,
            targetReps: timed ? 0 : read("reps"),
            targetWeight: read("weight"),
            restSetSec: read("rest"),
          };
        },
      ),
    },
  };
}

export const prescriptionPhases = [
  ["warmUps", "Warm-up"],
  ["mainExercises", "Main exercises"],
  ["coolDowns", "Cool-down"],
] as const;
export type PrescriptionPhase = (typeof prescriptionPhases)[number][0];

export type ExerciseDraft = { id: string; exercise: PrescribedExercise; values: AdhocValues };
export type PrescriptionDraft = Record<PrescriptionPhase, ExerciseDraft[]>;

export function draftPrescription(prescription: WorkoutPrescription): PrescriptionDraft {
  function entries(phase: PrescriptionPhase) {
    return prescription[phase].map((exercise, index) => ({
      id: `${phase}:${index}`,
      exercise,
      values: {},
    }));
  }
  return {
    warmUps: entries("warmUps"),
    mainExercises: entries("mainExercises"),
    coolDowns: entries("coolDowns"),
  };
}

const exerciseFields = {
  sets: "targetSets",
  reps: "targetReps",
  seconds: "durationSeconds",
  weight: "targetWeight",
  rest: "restSetSec",
  exerciseRest: "restExerciseSec",
} as const satisfies Record<AdhocField, keyof PrescribedExercise>;

export function suggestedFieldValue(exercise: PrescribedExercise, field: AdhocField) {
  return String(exercise[exerciseFields[field]]);
}

export function savePrescription(draft: PrescriptionDraft) {
  if (!draft.mainExercises.length) throw new Error("Keep at least one main exercise.");
  function exercises(phase: PrescriptionPhase) {
    return draft[phase].map(({ exercise, values }) => {
      const updated = { ...exercise };
      for (const field of [
        ...prescriptionFields(exercise.durationSeconds > 0),
        "exerciseRest",
      ] as const) {
        const raw = values[field]?.trim();
        if (raw)
          updated[exerciseFields[field]] = readField(
            field,
            raw,
            exercise.exerciseName || "Exercise",
          );
      }
      return updated;
    });
  }
  return {
    warmUps: exercises("warmUps"),
    mainExercises: exercises("mainExercises"),
    coolDowns: exercises("coolDowns"),
  };
}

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
