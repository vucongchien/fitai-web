import { create } from "@bufbuild/protobuf";
import type { PrescribedExercise } from "@fitai/contracts/contracts/core/coaching/v1/message/coaching_messages_pb";
import {
  LogWorkoutSetRequestSchema,
  type WorkoutSetDetail,
} from "@fitai/contracts/contracts/core/workout_execution/v1/message/workout_execution_messages_pb";
import { useCallback, useState } from "react";
import { Text, View } from "react-native";

import { Action, Body, ErrorMessage, Field, styles } from "../ui/primitives";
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
  const targetDuration =
    draft?.request.targetDurationSeconds ??
    saved?.targetDurationSeconds ??
    exercise.durationSeconds;
  const timed = targetDuration > 0;
  const cameraDraft = draft?.request.formScore !== undefined;
  const [seconds, setSeconds] = useState(
    String(draft?.request.actualDurationSeconds ?? saved?.actualDurationSeconds ?? 0),
  );
  const [timing, setTiming] = useState(false);
  const [cameraMode, setCameraMode] = useState(false);
  const [reps, setReps] = useState(
    String(draft?.request.actualReps ?? saved?.actualReps ?? exercise.targetReps),
  );
  const [weight, setWeight] = useState(
    String(draft?.request.weight ?? saved?.weight ?? exercise.targetWeight),
  );
  const [rpe, setRpe] = useState(String(draft?.request.rpe ?? saved?.rpe ?? 0));
  const [error, setError] = useState("");

  const restoreCamera = useCallback((request: ReturnType<typeof manualSet>) => {
    setWeight(String(request.weight));
    setRpe(String(request.rpe));
    setReps(String(request.actualReps));
    setSeconds(String(request.actualDurationSeconds));
  }, []);

  function buildRequest(actual = Number(timed ? seconds : reps)) {
    if (!weight.trim() || !rpe.trim()) throw new Error("Enter weight and effort first.");
    const request = manualSet({
      sessionId,
      exerciseId: exercise.exerciseId,
      setNumber,
      targetReps: timed
        ? 0
        : (draft?.request.targetReps ?? saved?.targetReps ?? exercise.targetReps),
      actualReps: timed ? 0 : actual,
      targetDurationSeconds: timed ? targetDuration : 0,
      actualDurationSeconds: timed ? actual : 0,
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
      if (!(timed ? seconds : reps).trim() || !weight.trim() || !rpe.trim())
        throw new Error("Enter your result, weight and effort first.");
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
        Target: {exercise.targetSets} sets ×{" "}
        {timed ? `${targetDuration} seconds` : `${exercise.targetReps} reps`} ·{" "}
        {exercise.targetWeight} kg
      </Body>
      {cameraDraft ? (
        <Body>
          Saved camera result · Form {draft?.request.formScore}. Movement values are kept with their
          telemetry.
        </Body>
      ) : null}
      {exercise.notes ? <Body>{exercise.notes}</Body> : null}
      {timed ? (
        <TimedSetField
          value={seconds}
          targetSeconds={targetDuration}
          onChange={setSeconds}
          onRunning={setTiming}
          disabled={disabled || cameraDraft || cameraMode}
        />
      ) : (
        <Field
          label="Actual repetitions"
          keyboardType="number-pad"
          value={reps}
          onChangeText={setReps}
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
        label="Effort (0 = unrated, 1–10 = RPE)"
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
