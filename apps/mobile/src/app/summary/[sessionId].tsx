import { useQuery } from "@tanstack/react-query";
import { router, useLocalSearchParams } from "expo-router";
import { Text, View } from "react-native";

import { useAuth, useClients } from "../../auth/provider";
import { Action, Body, ErrorMessage, Loading, Screen, styles } from "../../ui/primitives";
import { ShareWorkout } from "../../workout/share-form";

export default function SummaryScreen() {
  const { sessionId } = useLocalSearchParams<{ sessionId: string }>();
  const { sessionKey } = useAuth();
  const clients = useClients();
  const result = useQuery({
    queryKey: [sessionKey, "workout-result", sessionId],
    queryFn: ({ signal }) => clients.workouts.getWorkoutSessionDetail({ sessionId }, { signal }),
    staleTime: 0,
  });
  const detail = result.data;
  return (
    <Screen title="Session result">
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
          {detail.status === "IN_PROGRESS" ? (
            <Action
              title="Resume workout"
              onPress={() =>
                router.replace({ pathname: "/session/[sessionId]", params: { sessionId } })
              }
            />
          ) : null}
          <Body>
            {detail.totalSets} sets · {detail.totalVolume.toFixed(1)} kg total volume
          </Body>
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
                <Text style={styles.rowTitle}>Set {set.setNumber}</Text>
                <Body>
                  {set.targetDurationSeconds > 0
                    ? `${set.actualDurationSeconds} / ${set.targetDurationSeconds} seconds`
                    : `${set.actualReps} / ${set.targetReps} reps`}{" "}
                  · {set.weight} kg
                </Body>
              </View>
            ))
          )}
          {detail.status === "COMPLETED" ? (
            <ShareWorkout key={`${sessionKey}:${sessionId}`} sessionId={sessionId} />
          ) : null}
          <Action title="Back to home" onPress={() => router.dismissTo("/")} />
        </>
      ) : null}
    </Screen>
  );
}
