import { Code, ConnectError } from "@connectrpc/connect";
import { router } from "expo-router";
import { useState } from "react";
import { Text, View } from "react-native";

import { useAccountWrite } from "../api/use-account-write";
import { useAuth, useClients } from "../auth/provider";
import { Action, Body, ErrorMessage, Field, Screen, styles } from "../ui/primitives";
import {
  confirmedAdhocPlan,
  draftPrescription,
  moveExercise,
  prescriptionFields,
  prescriptionPhases,
  savePrescription,
  suggestedFieldValue,
  type AdhocField,
  type ExerciseDraft,
  type PrescriptionDraft,
  type PrescriptionPhase,
} from "../workout/adhoc-model";
import { PrescriptionFields } from "../workout/prescription-fields";

export default function CoachWorkout() {
  const clients = useClients();
  const { userId } = useAuth();
  const write = useAccountWrite();
  const [prompt, setPrompt] = useState("");
  const [minutes, setMinutes] = useState("30");
  const [proposal, setProposal] = useState<{ reasoning: string; draft: PrescriptionDraft }>();
  const [editing, setEditing] = useState<string>();
  const [error, setError] = useState("");

  function updatePhase(
    phase: PrescriptionPhase,
    update: (entries: ExerciseDraft[]) => ExerciseDraft[],
  ) {
    setProposal(
      (current) =>
        current && {
          ...current,
          draft: { ...current.draft, [phase]: update(current.draft[phase]) },
        },
    );
    setError("");
  }

  function suggest() {
    const durationMinutes = Number(minutes);
    if (
      !prompt.trim() ||
      !/^\d+$/.test(minutes) ||
      !Number.isSafeInteger(durationMinutes) ||
      durationMinutes < 1 ||
      durationMinutes > 2147483647
    ) {
      setError("Describe the workout and enter a positive number of minutes.");
      return;
    }
    setError("");
    void write.run(
      async (signal) => {
        const result = await clients.coaching.suggestAdHocSession(
          { hint: { freeText: prompt.trim(), durationMinutes } },
          { signal, timeoutMs: 120_000 },
        );
        if (!result.prescription?.mainExercises.length)
          throw new ConnectError(
            "The coach did not return a workout to review.",
            Code.FailedPrecondition,
          );
        return { reasoning: result.reasoning, draft: draftPrescription(result.prescription) };
      },
      (result) => {
        setEditing(undefined);
        setProposal(result);
      },
    );
  }

  function save(draft: PrescriptionDraft) {
    try {
      const prescription = savePrescription(draft);
      setError("");
      void write.run(
        async (signal) =>
          confirmedAdhocPlan(
            await clients.coaching.createAdhocSessionPlan({ prescription }, { signal }),
            userId,
          ),
        (plan) =>
          router.replace({ pathname: "/plan/[planId]", params: { planId: plan.sessionPlanId } }),
      );
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Check your workout changes.");
    }
  }
  return (
    <Screen title="Ask your coach">
      <Field
        label="What would you like to train?"
        multiline
        value={prompt}
        editable={!write.locked}
        onChangeText={(value) => {
          setPrompt(value);
          setProposal(undefined);
        }}
      />
      <Field
        label="Available minutes"
        value={minutes}
        keyboardType="number-pad"
        editable={!write.locked}
        onChangeText={(value) => {
          setMinutes(value);
          setProposal(undefined);
        }}
      />
      <Action
        title={write.pending ? "Working…" : "Suggest a workout"}
        disabled={write.locked}
        onPress={suggest}
      />
      {proposal ? (
        <>
          {proposal.reasoning ? <Body>{proposal.reasoning}</Body> : null}
          {prescriptionPhases.map(([phase, title]) => {
            const entries = proposal.draft[phase];
            if (!entries.length) return null;
            return (
              <View key={phase} style={styles.field}>
                <Text accessibilityRole="header" style={styles.rowTitle}>
                  {title}
                </Text>
                {entries.map((entry, index) => {
                  const { id, exercise } = entry;
                  const name = exercise.exerciseName || "Exercise";
                  const timed = exercise.durationSeconds > 0;
                  const summary = (field: AdhocField) =>
                    entry.values[field]?.trim() || suggestedFieldValue(exercise, field);
                  return (
                    <View key={id} style={styles.row}>
                      <Text style={styles.label}>
                        {index + 1}. {name}
                      </Text>
                      <Body>
                        {summary("sets")} sets ×{" "}
                        {timed ? `${summary("seconds")}s` : `${summary("reps")} reps`}
                        {" · "}
                        {summary("weight")} kg
                        {exercise.targetRpe > 0 ? ` · RPE ${exercise.targetRpe}` : ""}
                      </Body>
                      <Body>
                        Rest {summary("rest")}s between sets · {summary("exerciseRest")}s before the
                        next exercise
                      </Body>
                      {exercise.notes ? <Body>{exercise.notes}</Body> : null}
                      <Action
                        title={editing === id ? "Done editing" : `Edit ${name}`}
                        variant="secondary"
                        disabled={write.locked}
                        onPress={() => setEditing(editing === id ? undefined : id)}
                      />
                      {editing === id ? (
                        <>
                          <Body>Clear a field to use the suggested value.</Body>
                          <PrescriptionFields
                            fields={[...prescriptionFields(timed), "exerciseRest"]}
                            disabled={write.locked}
                            value={(field) =>
                              entry.values[field] ?? suggestedFieldValue(exercise, field)
                            }
                            onChange={(field, value) =>
                              updatePhase(phase, (current) =>
                                current.map((item) =>
                                  item.id === id
                                    ? { ...item, values: { ...item.values, [field]: value } }
                                    : item,
                                ),
                              )
                            }
                          />
                          <Action
                            title={`Remove ${name}`}
                            variant="secondary"
                            disabled={
                              write.locked || (phase === "mainExercises" && entries.length === 1)
                            }
                            onPress={() => {
                              setEditing(undefined);
                              updatePhase(phase, (current) =>
                                current.filter((item) => item.id !== id),
                              );
                            }}
                          />
                        </>
                      ) : null}
                      {entries.length > 1 ? (
                        <>
                          <Action
                            title={`Move ${name} up`}
                            variant="secondary"
                            disabled={write.locked || index === 0}
                            onPress={() =>
                              updatePhase(phase, (current) => moveExercise(current, index, -1))
                            }
                          />
                          <Action
                            title={`Move ${name} down`}
                            variant="secondary"
                            disabled={write.locked || index === entries.length - 1}
                            onPress={() =>
                              updatePhase(phase, (current) => moveExercise(current, index, 1))
                            }
                          />
                        </>
                      ) : null}
                      {exercise.exerciseId ? (
                        <Action
                          title={`Instructions: ${name}`}
                          variant="secondary"
                          disabled={write.locked}
                          onPress={() =>
                            router.push({
                              pathname: "/workout/[exerciseId]",
                              params: { exerciseId: exercise.exerciseId },
                            })
                          }
                        />
                      ) : null}
                    </View>
                  );
                })}
              </View>
            );
          })}
          {error || write.error ? <ErrorMessage>{error || write.error}</ErrorMessage> : null}
          <Action
            title="Save & review this workout"
            disabled={write.locked}
            onPress={() => save(proposal.draft)}
          />
        </>
      ) : error || write.error ? (
        <ErrorMessage>{error || write.error}</ErrorMessage>
      ) : null}
      {write.uncertain ? (
        <Body>The result is uncertain. Check your workouts before requesting another copy.</Body>
      ) : null}
    </Screen>
  );
}
