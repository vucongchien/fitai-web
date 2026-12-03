import type {
  PrescribedExercise,
  WorkoutPrescription,
} from "@fitai/contracts/contracts/core/coaching/v1/message/coaching_messages_pb";
import type { WorkoutSetDetail } from "@fitai/contracts/contracts/core/workout_execution/v1/message/workout_execution_messages_pb";

export function prescribedExercises(prescription?: WorkoutPrescription) {
  return [
    ...(prescription?.warmUps ?? []).map((exercise) => ({ phase: "Warm-up", exercise })),
    ...(prescription?.mainExercises ?? []).map((exercise) => ({ phase: "Main workout", exercise })),
    ...(prescription?.coolDowns ?? []).map((exercise) => ({ phase: "Cool-down", exercise })),
  ];
}

type ExerciseBlock = { phase: string; exercise: PrescribedExercise };

export function workoutProgress(blocks: ExerciseBlock[], sets: WorkoutSetDetail[]) {
  const saved = new Map<string, Set<number>>();
  for (const set of sets) {
    if (set.setNumber < 1) continue;
    const numbers = saved.get(set.exerciseId) ?? new Set<number>();
    numbers.add(set.setNumber);
    saved.set(set.exerciseId, numbers);
  }
  const offsets = new Map<string, number>();
  const progress = blocks.map(({ phase, exercise }) => {
    const previous = offsets.get(exercise.exerciseId) ?? 0;
    const target = Math.max(1, exercise.targetSets);
    const last = previous + target;
    offsets.set(exercise.exerciseId, last);
    const numbers = saved.get(exercise.exerciseId);
    const completed = numbers
      ? [...numbers].filter((number) => number > previous && number <= last).length
      : 0;
    let next = previous + 1;
    while (next <= last && numbers?.has(next)) next++;
    return {
      phase,
      exercise,
      target,
      completed,
      first: previous + 1,
      last,
      next: next <= last ? next : undefined,
    };
  });
  return progress.map((block) => {
    const id = block.exercise.exerciseId;
    const final = offsets.get(id) === block.last;
    const extra = final ? Math.max(block.last, ...(saved.get(id) ?? [])) + 1 : undefined;
    return { ...block, extra };
  });
}

/** A timed plan line stores its seconds in the set's repetition fields. */
export function measuredIn(
  blocks: { exercise: PrescribedExercise; first: number; last: number; extra?: number }[],
  set: { exerciseId: string; setNumber: number },
): "seconds" | "reps" {
  const owner = blocks.find((block) => containsSet(block, set));
  return owner && owner.exercise.durationSeconds > 0 ? "seconds" : "reps";
}

export function containsSet(
  block: { exercise: PrescribedExercise; first: number; last: number; extra?: number },
  set: { exerciseId: string; setNumber: number },
) {
  return (
    block.exercise.exerciseId === set.exerciseId &&
    set.setNumber >= block.first &&
    (set.setNumber <= block.last || block.extra !== undefined)
  );
}
