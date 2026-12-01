import type { PrescribedExercise } from "@fitai/contracts/contracts/core/coaching/v1/message/coaching_messages_pb";
import { useQuery } from "@tanstack/react-query";
import { router, useLocalSearchParams } from "expo-router";
import { useRef, useState } from "react";
import { Alert, Text, View } from "react-native";

import { useAuth, useClients } from "../../auth/provider";
import { Action, Body, ErrorMessage, Field, Loading, Screen, styles } from "../../ui/primitives";
import { workoutDrafts } from "../../workout/drafts";
import { ManualSession, manualSet, resolveSet, type SetDraft } from "../../workout/manual-session";

function SetEditor({
  exercise,
  sessionId,
  setNumber,
  draft,
  disabled,
  onSave,
  onKeep,
}: {
  exercise: PrescribedExercise;
  sessionId: string;
  setNumber: number;
  draft?: SetDraft;
  disabled: boolean;
  onSave: (request: ReturnType<typeof manualSet>) => Promise<void>;
  onKeep: (request: ReturnType<typeof manualSet>) => Promise<void>;
}) {
  const [reps, setReps] = useState(String(draft?.request.actualReps ?? exercise.targetReps));
  const [weight, setWeight] = useState(String(draft?.request.weight ?? exercise.targetWeight));
  const [rpe, setRpe] = useState(String(draft?.request.rpe ?? 0));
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
          targetReps: exercise.targetReps,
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
        title="Record set"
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

function Session({
  sessionId,
  userId,
  accountSignal,
}: {
  sessionId: string;
  userId: string;
  accountSignal: AbortSignal;
}) {
  const clients = useClients();
  const { sessionKey } = useAuth();
  const [controller] = useState(
    () =>
      new ManualSession({
        userId,
        sessionId,
        signal: accountSignal,
        api: clients.workouts,
        drafts: workoutDrafts,
      }),
  );
  const busy = useRef(false);
  const [pending, setPending] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [selected, setSelected] = useState(0);
  const session = useQuery({
    queryKey: [sessionKey, "workout", sessionId],
    staleTime: 0,
    queryFn: async ({ signal }) => {
      const [detail, draft] = await Promise.all([
        clients.workouts.getWorkoutSessionDetail({ sessionId }, { signal }),
        workoutDrafts.read(userId, sessionId, signal),
      ]);
      if (detail.userId !== userId) throw new Error("This workout belongs to another account.");
      const resolution = draft ? resolveSet(draft, detail) : undefined;
      if (resolution === "confirmed" && draft) await workoutDrafts.remove(userId, draft, signal);
      const plan = await clients.coaching.getSessionPlan(
        { sessionPlanId: detail.planId },
        { signal },
      );
      const prescription = plan.sessionPlan?.prescription;
      return {
        detail,
        draft: resolution === "confirmed" ? undefined : draft,
        resolution,
        exercises: [
          ...(prescription?.warmUps ?? []),
          ...(prescription?.mainExercises ?? []),
          ...(prescription?.coolDowns ?? []),
        ],
      };
    },
  });

  async function perform(action: () => Promise<void>) {
    if (busy.current) return;
    busy.current = true;
    setPending(true);
    setError("");
    setMessage("");
    try {
      await action();
    } catch (failure) {
      if (!accountSignal.aborted)
        setError(
          failure instanceof Error
            ? failure.message
            : "The operation could not be confirmed. Check the server before trying again.",
        );
    } finally {
      if (!accountSignal.aborted) {
        await session.refetch();
        setPending(false);
      }
      busy.current = false;
    }
  }

  async function end(kind: "complete" | "abort") {
    await perform(async () => {
      try {
        if (kind === "complete")
          await clients.workouts.completeWorkoutSession({ sessionId }, { signal: accountSignal });
        else
          await clients.workouts.abortWorkoutSession(
            { sessionId, reason: "Stopped by athlete on mobile" },
            { signal: accountSignal },
          );
      } catch {
        if (accountSignal.aborted) return;
      }
      const detail = await clients.workouts.getWorkoutSessionDetail(
        { sessionId },
        { signal: accountSignal },
      );
      if (["COMPLETED", "ABORTED", "ANOMALOUS"].includes(detail.status))
        router.replace({ pathname: "/summary/[sessionId]", params: { sessionId } });
      else
        throw new Error(
          "The session has not ended on the server. Reload and check your connection.",
        );
    });
  }

  const data = session.data;
  const exercise = data?.draft
    ? data.exercises.find((item) => item.exerciseId === data.draft?.request.exerciseId)
    : data?.exercises[selected];
  const setNumber =
    data?.draft?.request.setNumber ??
    Math.max(
      0,
      ...(data?.detail.sets
        .filter((set) => set.exerciseId === exercise?.exerciseId)
        .map((set) => set.setNumber) ?? []),
    ) + 1;
  const blocked = data?.draft?.state === "uncertain";
  return (
    <Screen title="Your workout">
      {session.isPending ? <Loading label="Checking your workout and saved draft…" /> : null}
      {session.isError ? (
        <>
          <ErrorMessage>
            Could not load the latest workout. Your draft has been kept. Reconnect and retry.
          </ErrorMessage>
          <Action
            title="Reload workout"
            onPress={() => {
              void session.refetch();
            }}
          />
        </>
      ) : null}
      {error ? <ErrorMessage>{error}</ErrorMessage> : null}
      {message ? <Body>{message}</Body> : null}
      {data ? (
        <>
          <Body>
            {data.detail.status} · {data.detail.sets.length} recorded sets
          </Body>
          {data.detail.status !== "IN_PROGRESS" ? (
            <Action
              title="View session result"
              onPress={() =>
                router.replace({ pathname: "/summary/[sessionId]", params: { sessionId } })
              }
            />
          ) : (
            <>
              {data.exercises.length === 0 ? (
                <Body>No prescribed exercises are available for this session.</Body>
              ) : null}
              {blocked ? (
                <>
                  <ErrorMessage>
                    {data.resolution === "conflict"
                      ? "This set differs from the server record. Your local values are kept for review."
                      : "The last set has not been confirmed. Your values are kept; they will not be sent again automatically."}
                  </ErrorMessage>
                  <Body>
                    Draft: set {data.draft!.request.setNumber}, {data.draft!.request.actualReps}{" "}
                    reps, {data.draft!.request.weight} kg.
                  </Body>
                  <Action
                    title="Check server for this set"
                    disabled={pending}
                    onPress={() => {
                      void perform(async () => {
                        const resolution = await controller.reconcile(data.draft!);
                        setMessage(
                          resolution === "confirmed"
                            ? "The server has confirmed your set."
                            : "The set is still unresolved. Review the server record before continuing.",
                        );
                      });
                    }}
                  />
                  {data.resolution === "uncertain" && data.draft?.expectedVersion !== undefined ? (
                    <Action
                      title="Retry saving this set"
                      variant="secondary"
                      disabled={pending}
                      onPress={() => {
                        void perform(async () => {
                          const resolution = await controller.retry(data.draft!);
                          setMessage(
                            resolution === "confirmed"
                              ? "The server has confirmed your set."
                              : "Your set still needs review. Your draft has been kept.",
                          );
                        });
                      }}
                    />
                  ) : null}
                  {data.resolution === "conflict" ? (
                    <Action
                      title="Use server record"
                      variant="secondary"
                      disabled={pending}
                      onPress={() =>
                        Alert.alert(
                          "Use the server record?",
                          "Your local draft will be discarded. The set currently stored on the server will be kept.",
                          [
                            { text: "Keep draft", style: "cancel" },
                            {
                              text: "Use server record",
                              onPress: () => {
                                void perform(async () => {
                                  await controller.useServerRecord(data.draft!);
                                  setMessage(
                                    "The server record has been kept. You can continue with the next set.",
                                  );
                                });
                              },
                            },
                          ],
                        )
                      }
                    />
                  ) : null}
                </>
              ) : null}
              {!data.draft
                ? data.exercises.map((item, index) => (
                    <Action
                      key={`${index}:${item.exerciseId}`}
                      title={item.exerciseName || `Exercise ${index + 1}`}
                      variant="secondary"
                      disabled={pending || selected === index}
                      onPress={() => setSelected(index)}
                    />
                  ))
                : null}
              {exercise && !blocked ? (
                <SetEditor
                  key={`${exercise.exerciseId}:${setNumber}`}
                  exercise={exercise}
                  sessionId={sessionId}
                  setNumber={setNumber}
                  draft={data.draft}
                  disabled={pending || session.isError || session.isFetching}
                  onSave={(request) =>
                    perform(async () => {
                      const resolution = await controller.save(request);
                      setMessage(
                        resolution === "confirmed"
                          ? "Set confirmed. Rest before your next set."
                          : "The set has not been confirmed. Review your saved draft.",
                      );
                    })
                  }
                  onKeep={(request) =>
                    perform(async () => {
                      await workoutDrafts.write(
                        userId,
                        { request, expectedVersion: 0n, state: "draft" },
                        accountSignal,
                      );
                      setMessage("Draft kept on this device. It has not been sent to the server.");
                    })
                  }
                />
              ) : null}
              {pending ? <Loading label="Checking server confirmation…" /> : null}
              <Action
                title="Finish workout"
                disabled={pending || blocked || !!data.draft || session.isError}
                onPress={() =>
                  Alert.alert(
                    "Finish workout?",
                    "Only sets confirmed by the server will be included.",
                    [
                      { text: "Keep training", style: "cancel" },
                      {
                        text: "Finish workout",
                        onPress: () => {
                          void end("complete");
                        },
                      },
                    ],
                  )
                }
              />
              <Action
                title="Stop workout"
                variant="danger"
                disabled={pending || session.isError}
                onPress={() =>
                  Alert.alert(
                    "Stop workout?",
                    "Your recorded sets remain on the server. This workout will be marked as stopped.",
                    [
                      { text: "Keep training", style: "cancel" },
                      {
                        text: "Stop workout",
                        style: "destructive",
                        onPress: () => {
                          void end("abort");
                        },
                      },
                    ],
                  )
                }
              />
            </>
          )}
          {data.detail.sets.map((set) => (
            <View key={set.id} style={styles.row}>
              <Text style={styles.rowTitle}>
                Set {set.setNumber} ·{" "}
                {data.exercises.find((item) => item.exerciseId === set.exerciseId)?.exerciseName ||
                  "Exercise"}
              </Text>
              <Body>
                {set.actualReps} reps · {set.weight} kg ·{" "}
                {set.rpe > 0 ? `RPE ${set.rpe}` : "Unrated"}
              </Body>
            </View>
          ))}
        </>
      ) : null}
    </Screen>
  );
}

export default function SessionScreen() {
  const { sessionId } = useLocalSearchParams<{ sessionId: string }>();
  const { userId, sessionKey, accountSignal } = useAuth();
  if (!userId || !accountSignal)
    return (
      <Screen title="Session unavailable">
        <Body>Sign in to resume your workout.</Body>
      </Screen>
    );
  return (
    <Session
      key={`${sessionKey}:${sessionId}`}
      sessionId={sessionId}
      userId={userId}
      accountSignal={accountSignal}
    />
  );
}
