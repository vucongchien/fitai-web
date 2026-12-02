import type { WorkoutSetDetail } from "@fitai/contracts/contracts/core/workout_execution/v1/message/workout_execution_messages_pb";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { router, useLocalSearchParams } from "expo-router";
import { useRef, useState } from "react";
import { Alert, Text, View } from "react-native";

import { useAuth, useClients } from "../../auth/provider";
import { Action, Body, ErrorMessage, Loading, Screen, styles } from "../../ui/primitives";
import { workoutDrafts } from "../../workout/drafts";
import { ManualSession, resolveSet } from "../../workout/manual-session";
import { RestTimer } from "../../workout/rest-timer";
import { SetEditor } from "../../workout/set-editor";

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
  const cache = useQueryClient();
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
  const [editing, setEditing] = useState<WorkoutSetDetail>();
  const [restUntil, setRestUntil] = useState<number>();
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
      if (["COMPLETED", "ABORTED", "ANOMALOUS"].includes(detail.status)) {
        void cache.invalidateQueries({ queryKey: [sessionKey, "active-workout"] });
        void cache.invalidateQueries({ queryKey: [sessionKey, "workout-history"] });
        void cache.invalidateQueries({ queryKey: [sessionKey, "active-roadmap"] });
        router.replace({ pathname: "/summary/[sessionId]", params: { sessionId } });
      } else
        throw new Error(
          "The session has not ended on the server. Reload and check your connection.",
        );
    });
  }

  const data = session.data;
  const exercise = data?.draft
    ? data.exercises.find((item) => item.exerciseId === data.draft?.request.exerciseId)
    : editing
      ? data?.exercises.find((item) => item.exerciseId === editing.exerciseId)
      : data?.exercises[selected];
  const setNumber =
    data?.draft?.request.setNumber ??
    editing?.setNumber ??
    Math.max(
      0,
      ...(data?.detail.sets
        .filter((set) => set.exerciseId === exercise?.exerciseId)
        .map((set) => set.setNumber) ?? []),
    ) + 1;
  const blocked = data?.draft?.state === "uncertain";
  const expectedVersion = data?.draft?.expectedVersion ?? editing?.version ?? 0n;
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
                    Draft: set {data.draft!.request.setNumber},{" "}
                    {data.draft!.request.targetDurationSeconds > 0
                      ? `${data.draft!.request.actualDurationSeconds} seconds`
                      : `${data.draft!.request.actualReps} reps`}
                    , {data.draft!.request.weight} kg.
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
                      onPress={() => {
                        setSelected(index);
                        setEditing(undefined);
                      }}
                    />
                  ))
                : null}
              {exercise && !blocked ? (
                <SetEditor
                  key={`${exercise.exerciseId}:${setNumber}:${expectedVersion}`}
                  exercise={exercise}
                  sessionId={sessionId}
                  setNumber={setNumber}
                  draft={data.draft}
                  saved={
                    editing ??
                    (expectedVersion > 0n
                      ? data.detail.sets.find(
                          (set) =>
                            set.exerciseId === exercise.exerciseId && set.setNumber === setNumber,
                        )
                      : undefined)
                  }
                  disabled={pending || session.isError || session.isFetching}
                  onSave={(request) =>
                    perform(async () => {
                      const resolution =
                        expectedVersion > 0n
                          ? await controller.update(request, expectedVersion)
                          : await controller.save(request);
                      if (resolution === "confirmed") {
                        setEditing(undefined);
                        if (expectedVersion === 0n && exercise.restSetSec > 0)
                          setRestUntil(Date.now() + exercise.restSetSec * 1000);
                      }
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
                        { request, expectedVersion, state: "draft" },
                        accountSignal,
                      );
                      setMessage("Draft kept on this device. It has not been sent to the server.");
                    })
                  }
                />
              ) : null}
              {editing && !data.draft ? (
                <Action
                  title="Cancel set edit"
                  variant="secondary"
                  disabled={pending}
                  onPress={() => setEditing(undefined)}
                />
              ) : null}
              {data.draft?.state === "draft" ? (
                <Action
                  title="Discard local draft"
                  variant="secondary"
                  disabled={pending}
                  onPress={() =>
                    Alert.alert(
                      "Discard this draft?",
                      "Only the local unsent draft will be removed. Saved server sets are kept.",
                      [
                        { text: "Keep draft", style: "cancel" },
                        {
                          text: "Discard draft",
                          style: "destructive",
                          onPress: () => {
                            void perform(async () => {
                              await workoutDrafts.remove(userId, data.draft!, accountSignal);
                              setEditing(undefined);
                            });
                          },
                        },
                      ],
                    )
                  }
                />
              ) : null}
              {restUntil !== undefined ? (
                <RestTimer
                  key={restUntil}
                  deadline={restUntil}
                  onDismiss={() => setRestUntil(undefined)}
                />
              ) : null}
              {exercise && exercise.restExerciseSec > 0 ? (
                <Action
                  title={`Rest before next exercise (${exercise.restExerciseSec}s)`}
                  variant="secondary"
                  disabled={pending}
                  onPress={() => setRestUntil(Date.now() + exercise.restExerciseSec * 1000)}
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
                {set.targetDurationSeconds > 0
                  ? `${set.actualDurationSeconds} seconds`
                  : `${set.actualReps} reps`}{" "}
                · {set.weight} kg · {set.rpe > 0 ? `RPE ${set.rpe}` : "Unrated"}
              </Body>
              {data.detail.status === "IN_PROGRESS" &&
              !data.draft &&
              set.version > 0n &&
              set.formScore === undefined &&
              set.reps.length === 0 &&
              data.exercises.some((item) => item.exerciseId === set.exerciseId) ? (
                <Action
                  title={`Edit set ${set.setNumber}`}
                  variant="secondary"
                  disabled={pending || session.isFetching || session.isError}
                  onPress={() => {
                    setEditing(set);
                    setMessage("");
                    setError("");
                  }}
                />
              ) : null}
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
