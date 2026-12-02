import { useQuery } from "@tanstack/react-query";
import { useLocalSearchParams } from "expo-router";
import { Text, View } from "react-native";

import { LiveMatch } from "../../arena/live-match";
import { MatchResult } from "../../arena/match-result";
import { ongoingMatch, ownedMatch } from "../../arena/model";
import { useAuth, useClients } from "../../auth/provider";
import { Action, Body, ErrorMessage, Loading, Screen, styles } from "../../ui/primitives";

export default function MatchScreen() {
  const { matchId } = useLocalSearchParams<{ matchId: string }>();
  const { sessionKey, userId } = useAuth();
  const clients = useClients();
  const query = useQuery({
    queryKey: [sessionKey, "match", matchId],
    queryFn: async ({ signal }) => {
      const match = ownedMatch(
        (await clients.arena.getMatch({ matchId }, { signal })).match,
        userId,
      );
      if (match.matchId !== matchId) throw new Error("The server returned a different match.");
      return match;
    },
    staleTime: 0,
    refetchInterval: (state) => (state.state.data && ongoingMatch(state.state.data) ? 5000 : false),
  });
  return (
    <Screen title={query.data?.exerciseName || "Arena match"}>
      {query.isPending ? (
        <Loading label="Loading Arena…" />
      ) : query.isError ? (
        <>
          <ErrorMessage>Could not load this match for your account.</ErrorMessage>
          <Action
            title="Reload match"
            onPress={() => {
              void query.refetch();
            }}
          />
        </>
      ) : null}
      {query.data ? (
        <>
          <Body>
            {query.data.status} ·{" "}
            {query.data.challengeType === "DURATION" ? "Timed challenge" : "Repetition challenge"}
          </Body>
          {ongoingMatch(query.data)
            ? query.data.participants.map((participant) => (
                <View key={participant.user?.userId} style={styles.row}>
                  <Text style={styles.rowTitle}>
                    {participant.user?.displayName || "Athlete"}
                    {participant.user?.userId === userId ? " (you)" : ""}
                  </Text>
                  <Body>
                    {participant.scoreValue}{" "}
                    {query.data.challengeType === "DURATION" ? "seconds" : "reps"} ·{" "}
                    {participant.result}
                  </Body>
                </View>
              ))
            : null}
          {ongoingMatch(query.data) ? (
            <LiveMatch
              key={`${sessionKey}:${matchId}`}
              match={query.data}
              onResult={() => {
                void query.refetch();
              }}
            />
          ) : (
            <MatchResult match={query.data} userId={userId} />
          )}
        </>
      ) : null}
    </Screen>
  );
}
