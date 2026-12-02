import { Code, ConnectError } from "@connectrpc/connect";
import type { WorkoutSetDetail } from "@fitai/contracts/contracts/core/workout_execution/v1/message/workout_execution_messages_pb";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { router, useLocalSearchParams } from "expo-router";
import { useRef, useState } from "react";
import { Alert, Text, View } from "react-native";

import { useAuth, useClients } from "../../auth/provider";
import { reportInjury, type InjuryDraft } from "../../profile/injury-report";
import { Action, Body, ErrorMessage, Loading, Screen, styles } from "../../ui/primitives";
import { cameraCheckpoints } from "../../workout/camera-checkpoints";
import { workoutDrafts } from "../../workout/drafts";
import { ManualSession, resolveSet } from "../../workout/manual-session";
import { PainReport } from "../../workout/pain-report";
import { containsSet, prescribedExercises, workoutProgress } from "../../workout/prescription";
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
  const [selected, setSelected] = useState<number>();
  const [editing, setEditing] = useState<WorkoutSetDetail>();
  const [restOverride, setRestOverride] = useState<number | null>();
  const [restError, setRestError] = useState(false);
  const [reportingPain, setReportingPain] = useState(false);
  const [overload, setOverload] = useState(false);
  const session = useQuery({
    queryKey: [sessionKey, "workout", sessionId],
    staleTime: 0,
    queryFn: async ({ signal }) => {
      const [detail, draft, cameraRecovery] = await Promise.all([
        clients.workouts.getWorkoutSessionDetail({ sessionId }, { signal }),
        workoutDrafts.read(userId, sessionId, signal),
        cameraCheckpoints.latestForSession(userId, sessionId, signal).catch(() => undefined),
      ]);
      if (detail.userId !== userId || detail.sessionId !== sessionId)
        throw new Error("The server returned a different workout.");
      const resolution = draft ? resolveSet(draft, detail) : undefined;
      if (resolution === "confirmed" && draft) await workoutDrafts.remove(userId, draft, signal);
      const plan =
        detail.status === "IN_PROGRESS"
          ? await clients.coaching.getSessionPlan({ sessionPlanId: detail.planId }, { signal })
          : undefined;
      if (
        plan?.sessionPlan &&
        (plan.sessionPlan.sessionPlanId !== detail.planId ||
          (plan.sessionPlan.userId && plan.sessionPlan.userId !== userId))
      )
        throw new Error("The server returned a different workout plan.");
      return {
        detail,
        draft: resolution === "confirmed" ? undefined : draft,
        resolution,
        cameraRecovery:
          cameraRecovery &&
          !detail.sets.some(
            (set) =>
              set.exerciseId === cameraRecovery.exerciseId &&
              set.setNumber === cameraRecovery.setNumber,
          )
            ? cameraRecovery
            : undefined,
        blocks: prescribedExercises(plan?.sessionPlan?.prescription),
      };
    },
  });
  const restKey = [sessionKey, "workout-rest", sessionId];
  const savedRest = useQuery({
    queryKey: restKey,
    enabled: session.data?.detail.status === "IN_PROGRESS",
    staleTime: Infinity,
    retry: false,
    queryFn: async ({ signal }) =>
      (await workoutDrafts.readRest(userId, sessionId, signal)) ?? null,
  });
  const restoredDeadline = savedRest.data ?? 0;
  const restUntil =
    restOverride === undefined && restoredDeadline > Date.now() ? restoredDeadline : restOverride;

  async function persistRest(deadline: number | undefined) {
    await workoutDrafts.writeRest(userId, sessionId, deadline, accountSignal);
    if (!accountSignal.aborted) cache.setQueryData(restKey, deadline ?? null);
  }

  function changeRest(deadline: number | undefined) {
    if (accountSignal.aborted) return;
    setRestOverride(deadline ?? null);
    setRestError(false);
    void persistRest(deadline).catch(() => {
      if (!accountSignal.aborted) setRestError(true);
    });
  }

  async function perform(action: () => Promise<void>) {
    if (busy.current) return;
    busy.current = true;
    setPending(true);
    setOverload(false);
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

  async function end(
    request:
      | { kind: "complete"; confirmOverload?: true }
      | { kind: "abort"; reason: "pain"; injury?: InjuryDraft }
      | { kind: "abort"; reason: "out-of-time" | "uncomfortable" },
  ) {
    await perform(async () => {
      try {
        if (request.kind === "complete")
          await clients.workouts.completeWorkoutSession(
            { sessionId, confirmOverload: request.confirmOverload },
            { signal: accountSignal },
          );
        else
          await clients.workouts.abortWorkoutSession(
            { sessionId, reason: request.reason },
            { signal: accountSignal },
          );
      } catch (failure) {
        if (accountSignal.aborted) return;
        const rpc = ConnectError.from(failure);
        if (
          request.kind === "complete" &&
          !request.confirmOverload &&
          rpc.code === Code.FailedPrecondition &&
          rpc.rawMessage.includes(
            "training load exceeds 250% of recent average; user confirmation required",
          )
        ) {
          setOverload(true);
          return;
        }
      }
      const detail = await clients.workouts.getWorkoutSessionDetail(
        { sessionId },
        { signal: accountSignal },
      );
      if (accountSignal.aborted) return;
      if (detail.userId !== userId || detail.sessionId !== sessionId)
        throw new Error("The server returned a different workout.");
      if (["COMPLETED", "ABORTED", "ANOMALOUS"].includes(detail.status)) {
        await Promise.all([
          cameraCheckpoints
            .clearSession(userId, sessionId, accountSignal)
            .catch(() => console.warn("Camera recovery cleanup is incomplete.")),
          persistRest(undefined).catch(() => console.warn("Rest timer cleanup is incomplete.")),
        ]);
        if (accountSignal.aborted) return;
        void cache.invalidateQueries({ queryKey: [sessionKey, "active-workout"] });
        void cache.invalidateQueries({ queryKey: [sessionKey, "workout-history"] });
        void cache.invalidateQueries({ queryKey: [sessionKey, "personal-records"] });
        void cache.invalidateQueries({ queryKey: [sessionKey, "active-roadmap"] });
        if (request.kind === "abort" && request.reason === "pain") {
          if (detail.status !== "ABORTED")
            throw new Error("The workout already ended. The pain report could not be recorded.");
          let injuryStatus: "none" | "saved" | "existing" | "unconfirmed" = "none";
          if (request.injury) {
            try {
              const history = await reportInjury(
                clients.profile,
                userId,
                request.injury,
                accountSignal,
              );
              if (accountSignal.aborted) return;
              cache.setQueryData([sessionKey, "injury-history"], history);
              injuryStatus = "saved";
            } catch (failure) {
              injuryStatus =
                ConnectError.from(failure).code === Code.AlreadyExists ? "existing" : "unconfirmed";
              void cache.invalidateQueries({ queryKey: [sessionKey, "injury-history"] });
            }
            if (accountSignal.aborted) return;
            void cache.invalidateQueries({ queryKey: [sessionKey, "profile"] });
            void cache.invalidateQueries({ queryKey: [sessionKey, "generation"] });
          }
          router.replace({
            pathname: "/summary/[sessionId]",
            params: { sessionId, pain: injuryStatus },
          });
          return;
        }
        router.replace({ pathname: "/summary/[sessionId]", params: { sessionId } });
      } else
        throw new Error(
          "The session has not ended on the server. Reload and check your connection.",
        );
    });
  }

  const data = session.data;
  const progress = workoutProgress(data?.blocks ?? [], data?.detail.sets ?? []);
  const activeSet = data?.draft?.request ?? editing;
  const recovery = activeSet ?? (selected === undefined ? data?.cameraRecovery : undefined);
  const recoveryIndex = recovery ? progress.findIndex((block) => containsSet(block, recovery)) : -1;
  const nextIndex = progress.findIndex((block) => block.next !== undefined);
  const selectedIndex = activeSet || recoveryIndex >= 0 ? recoveryIndex : (selected ?? nextIndex);
  const block = progress[selectedIndex];
  const exercise = block?.exercise;
  const setNumber = recoveryIndex >= 0 ? recovery?.setNumber : (block?.next ?? block?.extra);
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
      {error && !(reportingPain && data?.detail.status === "IN_PROGRESS") ? (
        <ErrorMessage>{error}</ErrorMessage>
      ) : null}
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
              <Action
                title="Report pain"
                variant="danger"
                disabled={pending || session.isError}
                onPress={() => {
                  setError("");
                  setReportingPain(true);
                }}
              />
              {reportingPain ? (
                <PainReport
                  pending={pending}
                  error={error}
                  onCancel={() => {
                    setReportingPain(false);
                    setError("");
                  }}
                  onStop={(injury) => {
                    void end({ kind: "abort", reason: "pain", injury });
                  }}
                />
              ) : null}
              {progress.length === 0 ? (
                <Body>No prescribed exercises are available for this session.</Body>
              ) : null}
              {activeSet && recoveryIndex < 0 && !blocked ? (
                <ErrorMessage>This set no longer matches the current workout plan.</ErrorMessage>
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
                ? progress.map(
                    ({ exercise: item, phase, completed, target, next, extra }, index) => (
                      <Action
                        key={`${index}:${item.exerciseId}`}
                        title={`${phase} · ${item.exerciseName || "Exercise"} · ${completed}/${target} sets`}
                        variant="secondary"
                        disabled={
                          pending ||
                          (next === undefined && extra === undefined) ||
                          (!editing && selectedIndex === index)
                        }
                        onPress={() => {
                          setSelected(index);
                          setEditing(undefined);
                        }}
                      />
                    ),
                  )
                : null}
              {progress.length > 0 && nextIndex < 0 ? (
                <Body>All prescribed sets are recorded.</Body>
              ) : null}
              {block &&
              recoveryIndex < 0 &&
              block.next === undefined &&
              block.extra !== undefined ? (
                <Body>Recording an extra set.</Body>
              ) : null}
              {exercise && setNumber !== undefined && !blocked && block ? (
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
                  disabled={pending || reportingPain || session.isError || session.isFetching}
                  pauseTracking={reportingPain}
                  onSave={(request) =>
                    perform(async () => {
                      const resolution =
                        expectedVersion > 0n
                          ? await controller.update(request, expectedVersion)
                          : await controller.save(request);
                      await cameraCheckpoints
                        .remove(userId, request, accountSignal)
                        .catch(() => console.warn("Camera recovery cleanup is incomplete."));
                      if (resolution === "confirmed") {
                        setEditing(undefined);
                        if (expectedVersion === 0n) {
                          const finishedExercise =
                            setNumber <= block.last && block.completed === block.target - 1;
                          const restSeconds = finishedExercise
                            ? exercise.restExerciseSec
                            : exercise.restSetSec;
                          if (finishedExercise) setSelected(undefined);
                          if (
                            restSeconds > 0 &&
                            (!finishedExercise ||
                              progress.some(
                                (item, index) => index !== selectedIndex && item.next !== undefined,
                              ))
                          )
                            changeRest(Date.now() + restSeconds * 1000);
                        }
                      }
                      setMessage(
                        resolution === "confirmed"
                          ? "Set confirmed."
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
                      await cameraCheckpoints
                        .remove(userId, request, accountSignal)
                        .catch(() => console.warn("Camera recovery cleanup is incomplete."));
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
              {restError || savedRest.isError ? (
                <ErrorMessage>Rest could not be saved or restored on this device.</ErrorMessage>
              ) : null}
              {restUntil != null ? (
                <RestTimer
                  key={restUntil}
                  deadline={restUntil}
                  disabled={pending}
                  onChange={changeRest}
                />
              ) : null}
              {exercise && exercise.restExerciseSec > 0 ? (
                <Action
                  title={`Rest before next exercise (${exercise.restExerciseSec}s)`}
                  variant="secondary"
                  disabled={pending}
                  onPress={() => changeRest(Date.now() + exercise.restExerciseSec * 1000)}
                />
              ) : null}
              {pending ? <Loading label="Checking server confirmation…" /> : null}
              {overload ? (
                <View style={styles.row}>
                  <ErrorMessage>
                    This workout’s volume is much higher than your recent average. Review your sets
                    before finishing.
                  </ErrorMessage>
                  <Action
                    title="Confirm and finish workout"
                    disabled={pending || blocked || !!data.draft || session.isError}
                    onPress={() => {
                      void end({ kind: "complete", confirmOverload: true });
                    }}
                  />
                  <Action
                    title="Keep reviewing"
                    variant="secondary"
                    onPress={() => setOverload(false)}
                  />
                </View>
              ) : null}
              <Action
                title="Finish workout"
                disabled={pending || overload || blocked || !!data.draft || session.isError}
                onPress={() =>
                  data.detail.sets.length === 0
                    ? Alert.alert(
                        "Nothing logged yet",
                        "There is no set to save. Cancel the workout or keep training.",
                        [
                          { text: "Keep training", style: "cancel" },
                          {
                            text: "Cancel workout",
                            style: "destructive",
                            onPress: () => {
                              void end({ kind: "abort", reason: "out-of-time" });
                            },
                          },
                        ],
                      )
                    : Alert.alert(
                        "Finish workout?",
                        "Only sets confirmed by the server will be included.",
                        [
                          { text: "Keep training", style: "cancel" },
                          {
                            text: "Finish workout",
                            onPress: () => {
                              void end({ kind: "complete" });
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
                        text: "Out of time",
                        style: "destructive",
                        onPress: () => {
                          void end({ kind: "abort", reason: "out-of-time" });
                        },
                      },
                      {
                        text: "Doesn't feel right",
                        onPress: () => {
                          void end({ kind: "abort", reason: "uncomfortable" });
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
                {progress.find((item) => item.exercise.exerciseId === set.exerciseId)?.exercise
                  .exerciseName || "Exercise"}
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
              progress.some((item) => containsSet(item, set)) ? (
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
