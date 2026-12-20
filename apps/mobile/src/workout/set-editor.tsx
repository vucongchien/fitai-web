import { create } from "@bufbuild/protobuf";
import type { PrescribedExercise } from "@fitai/contracts/contracts/core/coaching/v1/message/coaching_messages_pb";
import {
  LogWorkoutSetRequestSchema,
  type WorkoutSetDetail,
} from "@fitai/contracts/contracts/core/workout_execution/v1/message/workout_execution_messages_pb";
import { useCallback, useState } from "react";
import { Text, View } from "react-native";

import { Action, Body, ErrorMessage, Field, styles } from "../ui/primitives";
import { isCameraDraft } from "./camera-result";
import { manualSet, type SetDraft } from "./manual-session";
import { TimedSetField } from "./timed-set-field";
import { TrackedSet } from "./tracked-set";

export function SetEditor({
  exercise,
  sessionId,
  setNumber,
  draft,
  saved,
  disabled,
  pauseTracking,
  onSave,
  onKeep,
}: {
  exercise: PrescribedExercise;
  sessionId: string;
  setNumber: number;
  draft?: SetDraft;
  saved?: WorkoutSetDetail;
  disabled: boolean;
  pauseTracking?: boolean;
  onSave: (request: ReturnType<typeof manualSet>) => Promise<void>;
  onKeep: (request: ReturnType<typeof manualSet>) => Promise<void>;
}) {
  // The plan line gives the unit; a timed set keeps its seconds in the repetition fields.
  const timed = exercise.durationSeconds > 0;
  const target =
    draft?.request.targetReps ??
    saved?.targetReps ??
    (timed ? exercise.durationSeconds : exercise.targetReps);
  const cameraDraft = draft != null && isCameraDraft(draft.request);
  const [timing, setTiming] = useState(false);
  const [cameraMode, setCameraMode] = useState(false);
  const [result, setResult] = useState(
    String(draft?.request.actualReps ?? saved?.actualReps ?? ""),
  );
  const [weight, setWeight] = useState(String(draft?.request.weight ?? saved?.weight ?? ""));
  const [rpe, setRpe] = useState(String(draft?.request.rpe ?? saved?.rpe ?? ""));
  const [error, setError] = useState("");

  const restoreCamera = useCallback((request: ReturnType<typeof manualSet>) => {
    setWeight(String(request.weight));
    setRpe(String(request.rpe));
    setResult(String(request.actualReps));
  }, []);

  function buildRequest(actual = Number(result)) {
    if (!weight.trim() && exercise.targetWeight > 0) throw new Error("Enter actual weight first.");
    const request = manualSet({
      sessionId,
      exerciseId: exercise.exerciseId,
      setNumber,
      targetReps: target,
      actualReps: actual,
      weight: Number(weight.replace(",", ".")),
      rpe: Number(rpe.replace(",", ".")),
    });
    return cameraDraft && draft
      ? create(LogWorkoutSetRequestSchema, {
          ...request,
          formScore: draft.request.formScore,
          reps: draft.request.reps,
          cameraAngle: draft.request.cameraAngle,
        })
      : request;
  }
  async function submit(action: typeof onSave) {
    setError("");
    try {
      if (!result.trim()) throw new Error("Enter your result first.");
      await action(buildRequest());
    } catch (failure) {
      setError(
        failure instanceof Error
          ? failure.message
          : "This set could not be recorded. Check the saved draft before trying again.",
      );
    }
  }

  return (
    <View style={styles.panel}>
      <Text accessibilityRole="header" style={styles.rowTitle}>
        {saved ? "Edit " : ""}
        {exercise.exerciseName || "Exercise"} · Set {setNumber}
      </Text>
      <Body>
        Target: {exercise.targetSets} sets × {target} {timed ? "seconds" : "reps"} ·{" "}
        {exercise.targetWeight} kg
      </Body>
      {cameraDraft ? (
        <Body>
          Saved camera result
          {draft.request.formScore !== undefined ? " · Form " + draft.request.formScore : ""}.
          Movement values are kept with their telemetry.
        </Body>
      ) : null}
      {exercise.notes ? <Body>{exercise.notes}</Body> : null}
      {timed ? (
        <TimedSetField
          value={result}
          targetSeconds={target}
          onChange={setResult}
          onRunning={setTiming}
          disabled={disabled || cameraDraft || cameraMode}
        />
      ) : (
        <Field
          label="Actual repetitions"
          keyboardType="number-pad"
          value={result}
          onChangeText={setResult}
          editable={!disabled && !cameraDraft && !cameraMode}
        />
      )}
      <Field
        label="Weight (kg; 0 for bodyweight)"
        keyboardType="decimal-pad"
        value={weight}
        onChangeText={setWeight}
        editable={!disabled && !cameraMode}
      />
      <Field
        label="Effort (optional, 1–10 = RPE)"
        keyboardType="decimal-pad"
        value={rpe}
        onChangeText={setRpe}
        editable={!disabled && !cameraMode}
      />
      {!saved && !draft && !pauseTracking ? (
        <TrackedSet
          checkpointKey={{ sessionId, exerciseId: exercise.exerciseId, setNumber }}
          onModeChange={setCameraMode}
          onRestore={restoreCamera}
          exerciseId={exercise.exerciseId}
          exerciseName={exercise.exerciseName}
          timed={timed}
          disabled={disabled || timing}
          buildRequest={buildRequest}
          onSave={onSave}
          onKeep={onKeep}
        />
      ) : null}
      {error ? <ErrorMessage>{error}</ErrorMessage> : null}
      <Action
        title={saved ? "Save set changes" : "Record set"}
        disabled={disabled || timing || cameraMode}
        onPress={() => {
          void submit(onSave);
        }}
      />
      <Action
        title="Keep draft on this device"
        variant="secondary"
        disabled={disabled || timing || cameraMode}
        onPress={() => {
          void submit(onKeep);
        }}
      />
    </View>
  );
}
