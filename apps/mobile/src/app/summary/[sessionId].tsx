import { timestampDate } from "@bufbuild/protobuf/wkt";
import type { WorkoutSessionSummary } from "@fitai/contracts/contracts/core/workout_execution/v1/message/workout_execution_messages_pb";
import { useQuery } from "@tanstack/react-query";
import { router, useLocalSearchParams } from "expo-router";
import { Text, View } from "react-native";

import { useAccountWrite } from "../../api/use-account-write";
import { useAuth, useClients } from "../../auth/provider";
import { Action, Body, ErrorMessage, Loading, Screen, styles } from "../../ui/primitives";
import { prescribedExercises } from "../../workout/prescription";
import {
  previousWorkouts,
  recordsFromWorkout,
  sessionDuration,
  timestampMillis,
  volumeComparison,
} from "../../workout/session-result";
import { ShareWorkout } from "../../workout/share-form";
import { startPlan } from "../../workout/start-plan";

export default function SummaryScreen() {
  const { sessionId, pain } = useLocalSearchParams<{ sessionId: string; pain?: string }>();
  const { sessionKey, userId } = useAuth();
  const clients = useClients();
  const retryWrite = useAccountWrite();
  const result = useQuery({
    queryKey: [sessionKey, "workout-result", sessionId],
    queryFn: async ({ signal }) => {
      const detail = await clients.workouts.getWorkoutSessionDetail({ sessionId }, { signal });
      if (detail.sessionId !== sessionId || detail.userId !== userId)
        throw new Error("The server returned a different workout.");
      return detail;
    },
    staleTime: 0,
  });
  const detail = result.data;
  const planId = detail?.planId;
  const plan = useQuery({
    queryKey: [sessionKey, "result-plan", planId],
    enabled: !!planId && !!detail?.sets.length,
    queryFn: async ({ signal }) => {
      const response = await clients.coaching.getSessionPlan({ sessionPlanId: planId }, { signal });
      const value = response.sessionPlan;
      if (!value || value.sessionPlanId !== planId || (value.userId && value.userId !== userId))
        return [];
      return prescribedExercises(value.prescription);
    },
  });
  const names = new Map(
    plan.data?.map(({ exercise }) => [exercise.exerciseId, exercise.exerciseName]),
  );
  const ended = detail?.endedAt ? timestampDate(detail.endedAt) : undefined;
  const completed = detail?.status === "COMPLETED";
  const duration = sessionDuration(detail?.startedAt, detail?.endedAt);
  const exerciseIds = [
    ...new Set(
      detail?.sets
        .filter((set) => set.actualReps > 0 && set.weight > 0)
        .map((set) => set.exerciseId),
    ),
  ];
  const history = useQuery({
    queryKey: [sessionKey, "result-volume", sessionId, timestampMillis(detail?.startedAt)],
    enabled: completed && !!detail?.startedAt && detail.totalVolume > 0,
    queryFn: async ({ signal }) => {
      if (!detail) return null;
      const pageSize = 100;
      const earlier = new Map<string, WorkoutSessionSummary>();
      for (let offset = 0; ; offset += pageSize) {
        const { sessions } = await clients.workouts.getWorkoutHistory(
          { limit: pageSize, offset },
          { signal },
        );
        for (const item of previousWorkouts(sessions, detail)) earlier.set(item.sessionId, item);
        if (earlier.size >= 10 || sessions.length < pageSize)
          return volumeComparison(detail.totalVolume, [...earlier.values()]) ?? null;
      }
    },
  });
  const records = useQuery({
    queryKey: [sessionKey, "personal-records", "result", sessionId, exerciseIds],
    enabled: completed && !!exerciseIds.length,
    queryFn: ({ signal }) => clients.workouts.getPersonalRecords({ exerciseIds }, { signal }),
    refetchInterval: () => (Date.now() - timestampMillis(detail?.endedAt) < 25_000 ? 4000 : false),
  });
  const newRecords = detail ? recordsFromWorkout(records.data?.records ?? [], detail) : [];
  const stoppedForPain =
    detail?.status === "ABORTED" &&
    (pain === "none" || pain === "saved" || pain === "existing" || pain === "unconfirmed");
  if (stoppedForPain)
    return (
      <Screen title="You made the right call.">
        <Body>Your workout stopped because you reported pain. Your recorded sets were kept.</Body>
        {pain === "saved" ? (
          <Body>Injury saved to your profile. Your coach can use it when adjusting your plan.</Body>
        ) : null}
        {pain === "existing" ? (
          <Body>Your profile already has an active injury for this area.</Body>
        ) : null}
        {pain === "unconfirmed" ? (
          <ErrorMessage>
            Could not confirm the injury update. Check your injury history before adding it again.
          </ErrorMessage>
        ) : null}
        <Action title="Back to home" onPress={() => router.dismissTo("/")} />
        <Action
          title="Injury history"
          variant="secondary"
          onPress={() => router.push("/injuries")}
        />
      </Screen>
    );
  return (
    <Screen title={completed ? "Session complete." : "Session result"}>
      {result.isPending ? <Loading label="Loading the result from the server…" /> : null}
      {result.isError ? (
        <>
          <ErrorMessage>The result could not be loaded. Reconnect and check again.</ErrorMessage>
          <Action
            title="Reload result"
            onPress={() => {
              void result.refetch();
            }}
          />
        </>
      ) : null}
      {detail ? (
        <>
          <Body>Status: {detail.status}</Body>
          {ended && Number.isFinite(ended.getTime()) ? (
            <Body>Ended {ended.toLocaleString()}</Body>
          ) : null}
          {detail.status === "IN_PROGRESS" ? (
            <Action
              title="Resume workout"
              onPress={() =>
                router.replace({ pathname: "/session/[sessionId]", params: { sessionId } })
              }
            />
          ) : null}
          {detail.retryAllowed && planId && userId ? (
            <>
              <Action
                title={retryWrite.pending ? "Starting…" : "Train again"}
                disabled={retryWrite.locked}
                onPress={() => {
                  void retryWrite.run(
                    async (signal) => {
                      if (!signal) throw new Error("Sign in to start this workout.");
                      return startPlan({ clients, userId, planId, signal, allowRetry: true });
                    },
                    (started) => {
                      const id = started.session.sessionId;
                      router.replace({
                        pathname: "/session/[sessionId]",
                        params: { sessionId: id },
                      });
                    },
                  );
                }}
              />
              {retryWrite.error ? <ErrorMessage>{retryWrite.error}</ErrorMessage> : null}
              {retryWrite.uncertain ? (
                <Action
                  title="Check active workout"
                  variant="secondary"
                  onPress={() => router.replace("/")}
                />
              ) : null}
            </>
          ) : null}
          <Body>
            {detail.totalSets} sets · {detail.totalVolume.toFixed(1)} kg total volume
          </Body>
          {duration !== undefined ? <Body>Duration {duration} min</Body> : null}
          {history.data ? <Body>{history.data}</Body> : null}
          {history.isError ? <Body>Recent volume comparison unavailable.</Body> : null}
          {detail.averageFormScore !== undefined ? (
            <Body>Average form score {Math.round(detail.averageFormScore)}/100</Body>
          ) : null}
          <Body>
            {detail.averageRpe
              ? `Average effort: ${detail.averageRpe.toFixed(1)} RPE`
              : "Effort was not rated."}
          </Body>
          {detail.sets.length === 0 ? (
            <Body>No sets were recorded for this session.</Body>
          ) : (
            detail.sets.map((set) => (
              <View key={set.id} style={styles.row}>
                <Text style={styles.rowTitle}>
                  {names.get(set.exerciseId) || `Exercise ${set.exerciseId.slice(0, 8)}`} · Set{" "}
                  {set.setNumber}
                </Text>
                <Body>
                  {set.targetDurationSeconds > 0
                    ? `${set.actualDurationSeconds} / ${set.targetDurationSeconds} seconds`
                    : `${set.actualReps} / ${set.targetReps} reps`}{" "}
                  · {set.weight} kg
                </Body>
                {set.formScore !== undefined ? (
                  <Body>Form score {Math.round(set.formScore)}/100</Body>
                ) : null}
              </View>
            ))
          )}
          {detail.status === "COMPLETED" ? (
            <>
              {newRecords.length ? (
                <View style={styles.row}>
                  <Text accessibilityRole="header" style={styles.rowTitle}>
                    {newRecords.length === 1 ? "New personal record" : "New personal records"}
                  </Text>
                  {newRecords.map((record) => (
                    <Body key={record.exerciseId}>
                      {names.get(record.exerciseId) || `Exercise ${record.exerciseId.slice(0, 8)}`}{" "}
                      · {record.weight} kg × {record.reps} reps
                    </Body>
                  ))}
                </View>
              ) : null}
              {records.isError ? <Body>New records could not be checked.</Body> : null}
              <ShareWorkout key={`${sessionKey}:${sessionId}`} sessionId={sessionId} />
            </>
          ) : null}
          <Action title="Back to home" onPress={() => router.dismissTo("/")} />
        </>
      ) : null}
    </Screen>
  );
}
