import { useQuery } from "@tanstack/react-query";
import { Text, View } from "react-native";

import { useAuth, useClients } from "../auth/provider";
import { ListScreen } from "../ui/list-screen";
import { Action, Body, ErrorMessage, Loading, styles } from "../ui/primitives";

export default function LeaderboardScreen() {
  const clients = useClients();
  const { sessionKey, userId } = useAuth();
  const ranking = useQuery({
    queryKey: [sessionKey, "leaderboard"],
    queryFn: ({ signal }) => clients.gamification.getGlobalLeaderboard({ limit: 50 }, { signal }),
  });
  const standing = ranking.data?.myStanding;
  return (
    <ListScreen
      title="Train alongside others."
      data={ranking.data?.topEntries ?? []}
      keyExtractor={(item) => item.userId}
      refreshing={ranking.isRefetching}
      onRefresh={() => {
        void ranking.refetch();
      }}
      renderItem={({ item }) => (
        <View style={styles.row}>
          <Text style={styles.rowTitle}>
            {item.rank}. {item.displayName || "Athlete"}
            {item.userId === userId ? " (You)" : ""}
          </Text>
          <Body>
            {item.xp.toString()} XP · Level {item.level}
          </Body>
        </View>
      )}
    >
      <Body>Top 50 athletes by XP. Your pace and progress remain your own.</Body>
      {ranking.isPending ? (
        <Loading label="Loading leaderboard…" />
      ) : ranking.isError ? (
        <>
          <ErrorMessage>Could not load the leaderboard.</ErrorMessage>
          <Action
            title="Retry leaderboard"
            onPress={() => {
              void ranking.refetch();
            }}
          />
        </>
      ) : (
        <>
          {standing ? (
            <View style={styles.row}>
              <Text accessibilityRole="header" style={styles.rowTitle}>
                Your standing
              </Text>
              <Body>
                Rank {standing.rank} · {standing.xp.toString()} XP · Level {standing.level}
              </Body>
            </View>
          ) : (
            <Body>You do not have a ranking yet.</Body>
          )}
          {!ranking.data?.topEntries.length ? <Body>No ranked athletes yet.</Body> : null}
        </>
      )}
    </ListScreen>
  );
}
