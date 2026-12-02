import { timestampDate } from "@bufbuild/protobuf/wkt";
import { useInfiniteQuery, useQuery } from "@tanstack/react-query";
import { Image } from "expo-image";
import { router } from "expo-router";
import { useState } from "react";
import { FlatList, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { useAuth, useClients } from "../auth/provider";
import { MetricsForm } from "../profile/metrics-form";
import { loadedWorkoutStats } from "../profile/progress-model";
import {
  CalorieTrend,
  MuscleFocus,
  PhotoComparison,
  TrainingOverview,
} from "../profile/progress-overview";
import { ProgressTrend } from "../profile/progress-trend";
import { SocialTabs } from "../social/tabs";
import { Action, Body, ErrorMessage, Loading, Screen, styles } from "../ui/primitives";

const historyPageSize = 100;

export default function ProgressScreen() {
  const clients = useClients();
  const { sessionKey, userId } = useAuth();
  const [section, setSection] = useState<"workouts" | "metrics" | "new">("workouts");
  const metrics = useQuery({
    queryKey: [sessionKey, "metrics"],
    queryFn: async ({ signal }) => {
      const response = await clients.profile.getBodyMetricsHistory({}, { signal });
      if (response.userId !== userId) throw new Error("Measurements belong to another account.");
      return response;
    },
    enabled: section !== "workouts",
  });
  const history = useInfiniteQuery({
    queryKey: [sessionKey, "workout-history"],
    initialPageParam: 0,
    queryFn: ({ signal, pageParam }) =>
      clients.workouts.getWorkoutHistory({ limit: historyPageSize, offset: pageParam }, { signal }),
    getNextPageParam: (last, _pages, offset) =>
      last.sessions.length === historyPageSize ? offset + last.sessions.length : undefined,
    enabled: section === "workouts",
  });
  const sessions = history.data?.pages.flatMap((page) => page.sessions) ?? [];
  const workoutStats = history.data ? loadedWorkoutStats(sessions) : undefined;
  const tabs = (
    <>
      <SocialTabs<"workouts" | "metrics">
        value={section === "new" ? "metrics" : section}
        options={[
          { value: "workouts", label: "Workout history" },
          { value: "metrics", label: "Body measurements" },
        ]}
        onChange={setSection}
      />
      <View style={{ flexDirection: "row", flexWrap: "wrap", columnGap: 16 }}>
        <Action
          title="Personal records"
          variant="quiet"
          onPress={() => router.push("/personal-records")}
        />
        {section !== "new" ? (
          <Action title="Log a measurement" variant="quiet" onPress={() => setSection("new")} />
        ) : null}
      </View>
    </>
  );
  if (section === "new")
    return (
      <Screen title="Track your change.">
        {tabs}
        <MetricsForm
          key={sessionKey}
          onReview={() => {
            setSection("metrics");
            void metrics.refetch();
          }}
        />
      </Screen>
    );
  if (section === "metrics")
    return (
      <SafeAreaView style={styles.safe} edges={["left", "right", "bottom"]}>
        <FlatList
          key="metrics"
          contentContainerStyle={styles.content}
          keyboardShouldPersistTaps="handled"
          data={[...(metrics.data?.metrics ?? [])].sort(
            (a, b) => Date.parse(b.loggedAt) - Date.parse(a.loggedAt),
          )}
          keyExtractor={(item) => item.id}
          onRefresh={() => {
            void metrics.refetch();
          }}
          refreshing={metrics.isRefetching}
          ListHeaderComponent={
            <View style={styles.section}>
              <Text style={styles.title} accessibilityRole="header">
                Body measurements
              </Text>
              {tabs}
              {metrics.data?.metrics.length ? (
                <ProgressTrend metrics={metrics.data.metrics} />
              ) : null}
              <CalorieTrend />
              <MuscleFocus />
              {metrics.isSuccess ? <PhotoComparison metrics={metrics.data.metrics} /> : null}
              {metrics.isPending ? (
                <Loading label="Loading measurements…" />
              ) : metrics.isError ? (
                <>
                  <ErrorMessage>Could not load measurements.</ErrorMessage>
                  <Action
                    title="Retry measurements"
                    onPress={() => {
                      void metrics.refetch();
                    }}
                  />
                </>
              ) : !metrics.data?.metrics.length ? (
                <Body>No measurements recorded yet.</Body>
              ) : null}
            </View>
          }
          renderItem={({ item }) => (
            <View style={styles.row}>
              <Text style={styles.rowTitle}>{item.weightKg} kg</Text>
              <Body>{item.loggedAt}</Body>
              {item.progressPhotoUrl.startsWith("https://") ? (
                <Image
                  source={{ uri: item.progressPhotoUrl }}
                  style={{ width: 180, height: 180, borderRadius: 16 }}
                  cachePolicy="none"
                  contentFit="cover"
                />
              ) : null}
              {item.bodyFatPercent > 0 ? <Body>Body fat {item.bodyFatPercent}%</Body> : null}
              {item.heightCm > 0 ? <Body>Height {item.heightCm} cm</Body> : null}
            </View>
          )}
        />
      </SafeAreaView>
    );
  return (
    <SafeAreaView style={styles.safe} edges={["left", "right", "bottom"]}>
      <FlatList
        key="workouts"
        contentContainerStyle={styles.content}
        data={Array.from(new Map(sessions.map((item) => [item.sessionId, item])).values())}
        keyExtractor={(item) => item.sessionId}
        onRefresh={() => {
          void history.refetch();
        }}
        refreshing={history.isRefetching && !history.isFetchingNextPage}
        ListHeaderComponent={
          <View style={styles.section}>
            <Text style={styles.title} accessibilityRole="header">
              Progress
            </Text>
            {tabs}
            <TrainingOverview
              sessions={history.isSuccess ? sessions : undefined}
              partial={history.hasNextPage}
            />
            {workoutStats && workoutStats.count > 0 ? (
              <Body>
                {workoutStats.count} loaded workouts · {workoutStats.activeDays} training days (UTC)
                · {workoutStats.sets} sets · {Math.round(workoutStats.volume)} kg volume
              </Body>
            ) : null}
            {history.isPending ? (
              <Loading label="Loading workouts…" />
            ) : history.isError ? (
              <>
                <ErrorMessage>Could not load workout history.</ErrorMessage>
                <Action
                  title="Retry workouts"
                  onPress={() => {
                    void history.refetch();
                  }}
                />
              </>
            ) : !history.data?.pages[0]?.sessions.length ? (
              <Body>No completed workouts yet.</Body>
            ) : null}
          </View>
        }
        ListFooterComponent={
          history.hasNextPage ? (
            <Action
              title={history.isFetchingNextPage ? "Loading more…" : "Load more workouts"}
              disabled={history.isFetchingNextPage}
              onPress={() => {
                void history.fetchNextPage();
              }}
            />
          ) : null
        }
        renderItem={({ item }) => (
          <View style={styles.row}>
            <Text style={styles.rowTitle}>
              {item.date ? timestampDate(item.date).toLocaleDateString() : "Workout"}
            </Text>
            <Body>
              {item.totalSets} sets · {Math.round(item.totalVolume)} kg volume
            </Body>
            {item.averageFormScore !== undefined ? (
              <Body>Form score {Math.round(item.averageFormScore)}</Body>
            ) : null}
            <Action
              title="View session"
              variant="secondary"
              onPress={() => router.push(`/summary/${item.sessionId}`)}
            />
          </View>
        )}
      />
    </SafeAreaView>
  );
}
