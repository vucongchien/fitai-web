import { timestampDate } from "@bufbuild/protobuf/wkt";
import { useQuery } from "@tanstack/react-query";
import { router } from "expo-router";
import { Text, View } from "react-native";

import { useAuth, useClients } from "../auth/provider";
import { ListScreen } from "../ui/list-screen";
import { Action, Body, ErrorMessage, Loading, styles } from "../ui/primitives";

export default function AchievementsScreen() {
  const clients = useClients();
  const { sessionKey } = useAuth();
  const xp = useQuery({
    queryKey: [sessionKey, "xp"],
    queryFn: ({ signal }) => clients.gamification.getMyXp({}, { signal }),
  });
  const streak = useQuery({
    queryKey: [sessionKey, "streak"],
    queryFn: ({ signal }) => clients.gamification.getStreak({}, { signal }),
  });
  const wallet = useQuery({
    queryKey: [sessionKey, "wallet"],
    queryFn: ({ signal }) => clients.gamification.getWallet({}, { signal }),
  });
  const badges = useQuery({
    queryKey: [sessionKey, "badges"],
    queryFn: ({ signal }) => clients.gamification.getMyBadges({}, { signal }),
  });
  function refresh() {
    void Promise.all([xp.refetch(), streak.refetch(), wallet.refetch(), badges.refetch()]);
  }
  return (
    <ListScreen
      title="Progress you have earned."
      data={badges.data?.badges ?? []}
      keyExtractor={(item) => item.badgeCode}
      refreshing={
        xp.isRefetching || streak.isRefetching || wallet.isRefetching || badges.isRefetching
      }
      onRefresh={refresh}
      renderItem={({ item }) => (
        <View style={styles.row}>
          <Body>
            {item.isUnlocked ? "Unlocked" : "Not unlocked yet"} · {item.category}
          </Body>
          <Text accessibilityRole="header" style={styles.rowTitle}>
            {item.name}
          </Text>
          <Body>{item.description}</Body>
          {item.isUnlocked && item.unlockedAt ? (
            <Body>Earned {timestampDate(item.unlockedAt).toLocaleDateString()}</Body>
          ) : null}
        </View>
      )}
    >
      <Body>Your activity, levels and milestones, at your own pace.</Body>
      {xp.isPending || streak.isPending || wallet.isPending ? (
        <Loading label="Loading your activity…" />
      ) : null}
      {xp.isError ? (
        <ErrorMessage>XP could not be loaded.</ErrorMessage>
      ) : xp.data?.xpSummary ? (
        <Body>
          Level {xp.data.xpSummary.level} · {xp.data.xpSummary.xp.toString()} XP ·{" "}
          {xp.data.xpSummary.xpToNextLevel.toString()} XP to the next level
        </Body>
      ) : !xp.isPending ? (
        <Body>No XP record yet.</Body>
      ) : null}
      {streak.isError ? (
        <ErrorMessage>Your streak could not be loaded.</ErrorMessage>
      ) : streak.data?.streakSummary ? (
        <Body>
          {streak.data.streakSummary.currentStreak} active days in a row · longest{" "}
          {streak.data.streakSummary.longestStreak} days.
          {streak.data.streakSummary.isActiveToday
            ? " Activity recorded today."
            : " No activity recorded today."}
        </Body>
      ) : !streak.isPending ? (
        <Body>No activity streak yet.</Body>
      ) : null}
      {wallet.isError ? (
        <ErrorMessage>Your coin balance could not be loaded.</ErrorMessage>
      ) : wallet.data ? (
        <Body>FitCoins: {wallet.data.balance.toString()}</Body>
      ) : null}
      <Action
        title="View leaderboard"
        variant="secondary"
        onPress={() => router.push("/leaderboard")}
      />
      <Text accessibilityRole="header" style={styles.rowTitle}>
        Your badges
      </Text>
      {badges.isPending ? (
        <Loading label="Loading badges…" />
      ) : badges.isError ? (
        <ErrorMessage>Badges could not be loaded.</ErrorMessage>
      ) : badges.data ? (
        <Body>
          {badges.data.totalUnlocked} of {badges.data.totalAvailable} badges unlocked.
          {!badges.data.badges.length ? " No badges are available yet." : ""}
        </Body>
      ) : null}
      <Action title="Refresh achievements" variant="secondary" onPress={refresh} />
    </ListScreen>
  );
}
