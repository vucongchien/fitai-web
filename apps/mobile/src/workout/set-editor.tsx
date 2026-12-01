import type { PrescribedExercise } from "@fitai/contracts/contracts/core/coaching/v1/message/coaching_messages_pb";
import type { WorkoutSetDetail } from "@fitai/contracts/contracts/core/workout_execution/v1/message/workout_execution_messages_pb";
import { useState } from "react";
import { Text, View } from "react-native";

import { Action, Body, ErrorMessage, Field, styles } from "../ui/primitives";
import { manualSet, type SetDraft } from "./manual-session";

export function SetEditor({
  exercise,
  sessionId,
  setNumber,
  draft,
  saved,
  disabled,
  onSave,
  onKeep,
}: {
  exercise: PrescribedExercise;
  sessionId: string;
  setNumber: number;
  draft?: SetDraft;
  saved?: WorkoutSetDetail;
  disabled: boolean;
  onSave: (request: ReturnType<typeof manualSet>) => Promise<void>;
  onKeep: (request: ReturnType<typeof manualSet>) => Promise<void>;
}) {
  const [reps, setReps] = useState(
    String(draft?.request.actualReps ?? saved?.actualReps ?? exercise.targetReps),
  );
  const [weight, setWeight] = useState(
    String(draft?.request.weight ?? saved?.weight ?? exercise.targetWeight),
  );
  const [rpe, setRpe] = useState(String(draft?.request.rpe ?? saved?.rpe ?? 0));
  const [error, setError] = useState("");

  async function submit(action: typeof onSave) {
    setError("");
    try {
      if (!reps.trim() || !weight.trim() || !rpe.trim())
        throw new Error("Enter repetitions, weight and effort first.");
      await action(
        manualSet({
          sessionId,
          exerciseId: exercise.exerciseId,
          setNumber,
          targetReps: draft?.request.targetReps ?? saved?.targetReps ?? exercise.targetReps,
          actualReps: Number(reps),
          weight: Number(weight.replace(",", ".")),
          rpe: Number(rpe.replace(",", ".")),
        }),
      );
    } catch (failure) {
      setError(
        failure instanceof Error
          ? failure.message
          : "This set could not be recorded. Check the saved draft before trying again.",
      );
    }
  }

  return (
    <View style={styles.field}>
      <Text style={styles.rowTitle}>
        {saved ? "Edit " : ""}
        {exercise.exerciseName || "Exercise"} · Set {setNumber}
      </Text>
      <Body>
        Target: {exercise.targetSets} sets × {exercise.targetReps} reps · {exercise.targetWeight} kg
      </Body>
      {exercise.notes ? <Body>{exercise.notes}</Body> : null}
      {exercise.durationSeconds > 0 ? (
        <Body>
          This is a timed exercise ({exercise.durationSeconds} seconds). Duration tracking is not
          available in this manual recorder yet.
        </Body>
      ) : null}
      <Field
        label="Actual repetitions"
        keyboardType="number-pad"
        value={reps}
        onChangeText={setReps}
        editable={!disabled}
      />
      <Field
        label="Weight (kg; 0 for bodyweight)"
        keyboardType="decimal-pad"
        value={weight}
        onChangeText={setWeight}
        editable={!disabled}
      />
      <Field
        label="Effort (0 = unrated, 1–10 = RPE)"
        keyboardType="decimal-pad"
        value={rpe}
        onChangeText={setRpe}
        editable={!disabled}
      />
      {error ? <ErrorMessage>{error}</ErrorMessage> : null}
      <Action
        title={saved ? "Save set changes" : "Record set"}
        disabled={disabled || exercise.durationSeconds > 0}
        onPress={() => {
          void submit(onSave);
        }}
      />
      <Action
        title="Keep draft on this device"
        variant="secondary"
        disabled={disabled}
        onPress={() => {
          void submit(onKeep);
        }}
      />
    </View>
  );
}
