import { SessionPlanStatus } from "@fitai/contracts/contracts/core/coaching/v1/message/coaching_messages_pb";
import type { WorkoutSessionSummary } from "@fitai/contracts/contracts/core/workout_execution/v1/message/workout_execution_messages_pb";
import type { PeriodicMetric } from "@fitai/contracts/contracts/supporting/profile/v1/message/profile_messages_pb";
import { useQuery } from "@tanstack/react-query";
import { BACK_MUSCLES, FRONT_MUSCLES, type MuscleId } from "body-muscles";
import { Image } from "expo-image";
import { useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import Svg, { Circle, Line, Path, Polyline } from "react-native-svg";

import {
  resolveGoalMuscleIds,
  resolveZoneForMuscleId,
  ZONE_COLORS,
} from "../../../../src/features/progress/model/body-muscles";
import {
  FEMALE_BACK_MUSCLES,
  FEMALE_FRONT_MUSCLES,
} from "../../../../src/features/progress/model/female-muscles";
import { dayKeyFromCalendarDate } from "../../../../src/shared/api/bff/aggregate/day-key";
import { muscleGroupLabel } from "../../../../src/shared/lib/taxonomy";
import { optionalResult } from "../api/read-result";
import { useAuth, useClients } from "../auth/provider";
import { recentDays } from "../nutrition/model";
import { historyQuery, summaryQuery } from "../nutrition/queries";
import { useToday } from "../nutrition/today";
import { Action, Body, colors, ErrorMessage, Loading, styles } from "../ui/primitives";
import { calorieTrend, trainingDays, trendChart } from "./progress-model";
import { profileQuery } from "./queries";

export function TrainingOverview({
  sessions,
  partial,
}: {
  sessions?: WorkoutSessionSummary[];
  partial: boolean;
}) {
  const clients = useClients();
  const { sessionKey, userId } = useAuth();
  const today = useToday();
  const days = trainingDays(sessions ?? [], today);
  const from = days.at(-7)?.day ?? today;
  const profile = useQuery(profileQuery(clients, sessionKey));
  const roadmap = useQuery({
    queryKey: [sessionKey, "active-roadmap", "detail"],
    queryFn: ({ signal }) =>
      optionalResult(() => clients.coaching.getActiveRoadmap({}, { signal })),
  });
  if (!sessions) return null;
  const plans = (roadmap.data?.roadmap?.weekPlans ?? []).flatMap((week) =>
    week.dayPlans.flatMap((day) =>
      day.sessionPlans.filter((plan) => {
        const date = dayKeyFromCalendarDate(plan.scheduledDate ?? day.scheduledDate);
        return date && date >= from && date <= today;
      }),
    ),
  );
  const preferredSlots =
    profile.data?.userId === userId ? profile.data?.preferredWorkoutTimes.length : undefined;
  const target = plans.length || preferredSlots;
  const completed = plans.length
    ? plans.filter((plan) => plan.status === SessionPlanStatus.COMPLETED).length
    : days.slice(-7).reduce((sum, item) => sum + item.count, 0);
  return (
    <View style={styles.section}>
      <Text accessibilityRole="header" style={styles.rowTitle}>
        Weekly training goal
      </Text>
      {roadmap.isPending ? (
        <Loading label="Loading training goal…" />
      ) : roadmap.isError ? (
        <>
          <ErrorMessage>Could not load your training goal.</ErrorMessage>
          <Action
            title="Retry training goal"
            variant="secondary"
            onPress={() => {
              void roadmap.refetch();
            }}
          />
        </>
      ) : target ? (
        <Body>
          {completed} of {target} sessions in the last 7 days (UTC).
        </Body>
      ) : (
        <Body>Set a workout schedule to see your weekly goal.</Body>
      )}
      <Text accessibilityRole="header" style={styles.rowTitle}>
        Training calendar
      </Text>
      <Body>
        Last 12 weeks (UTC).{" "}
        {partial
          ? "Load more workouts to fill earlier dates."
          : "Colored days have recorded workouts."}
      </Body>
      <View style={local.calendar} accessibilityLabel="Recorded workouts in the last twelve weeks">
        {Array.from({ length: 12 }, (_, week) => days.slice(week * 7, week * 7 + 7)).map((week) => (
          <View key={week[0]?.day} style={local.week}>
            {week.map(({ day, count }) => (
              <View
                key={day}
                accessible
                accessibilityLabel={`${day}, ${count} workouts loaded`}
                style={[local.day, { backgroundColor: count ? colors.blue : colors.border }]}
              />
            ))}
          </View>
        ))}
      </View>
    </View>
  );
}

export function CalorieTrend() {
  const clients = useClients();
  const { sessionKey } = useAuth();
  const today = useToday();
  const history = useQuery(
    historyQuery(clients, sessionKey, recentDays(14, new Date(`${today}T00:00:00Z`))),
  );
  const points = calorieTrend(history.data?.meals ?? [], today);
  const goal = useQuery(summaryQuery(clients, sessionKey, today)).data?.targetCalories;
  const { points: chart, goalY } = trendChart(points, goal);
  return (
    <View style={styles.section}>
      <Text accessibilityRole="header" style={styles.rowTitle}>
        Calories consumed
      </Text>
      {history.isPending ? (
        <Loading label="Loading calories…" />
      ) : history.isError ? (
        <>
          <ErrorMessage>Could not load calorie history.</ErrorMessage>
          <Action
            title="Retry calories"
            variant="secondary"
            onPress={() => {
              void history.refetch();
            }}
          />
        </>
      ) : chart.length ? (
        <>
          <Body>
            {Math.round(points.reduce((total, point) => total + point.value, 0) / points.length)}{" "}
            kcal/day across {points.length} logged days in the last 14 days (UTC).
          </Body>
          {goalY !== undefined ? <Body>Goal {goal} kcal/day</Body> : null}
          <Svg viewBox="0 0 320 144" width="100%" height={144} accessible={false}>
            {goalY !== undefined ? (
              <Line
                x1={12}
                x2={308}
                y1={goalY}
                y2={goalY}
                stroke={colors.green}
                strokeDasharray={[6, 4]}
              />
            ) : null}
            <Polyline
              points={chart.map(({ x, y }) => `${x},${y}`).join(" ")}
              fill="none"
              stroke={colors.blue}
              strokeWidth={3}
            />
            {chart.map(({ id, x, y }) => (
              <Circle key={id} cx={x} cy={y} r={4} fill={colors.blue} />
            ))}
          </Svg>
        </>
      ) : (
        <Body>No meals logged in the last 14 days.</Body>
      )}
    </View>
  );
}

export function MuscleFocus() {
  const clients = useClients();
  const { sessionKey, userId } = useAuth();
  const profile = useQuery(profileQuery(clients, sessionKey));
  const [side, setSide] = useState<"front" | "back">("front");
  const data = profile.data?.userId === userId ? profile.data : undefined;
  const groups = (data?.preferredMuscleGroups ?? []).map(muscleGroupLabel).filter(Boolean);
  const goals = resolveGoalMuscleIds(groups);
  const female = data?.gender.toUpperCase() === "FEMALE";
  const muscles = female
    ? side === "front"
      ? FEMALE_FRONT_MUSCLES
      : FEMALE_BACK_MUSCLES
    : side === "front"
      ? FRONT_MUSCLES
      : BACK_MUSCLES;
  return (
    <View style={styles.section}>
      <Text accessibilityRole="header" style={styles.rowTitle}>
        Muscle focus
      </Text>
      {profile.isPending ? (
        <Loading label="Loading your training focus…" />
      ) : profile.isError ? (
        <>
          <ErrorMessage>Could not load your training focus.</ErrorMessage>
          <Action
            title="Retry training focus"
            variant="secondary"
            onPress={() => {
              void profile.refetch();
            }}
          />
        </>
      ) : (
        <>
          <Body>
            {groups.length
              ? groups.join(" · ")
              : "Select preferred muscle groups in your health profile."}
          </Body>
          <View style={local.row}>
            <Action
              title="Front"
              variant={side === "front" ? "primary" : "secondary"}
              onPress={() => setSide("front")}
            />
            <Action
              title="Back"
              variant={side === "back" ? "primary" : "secondary"}
              onPress={() => setSide("back")}
            />
          </View>
          <Svg
            viewBox={side === "front" ? "0 0 86 93" : "37 0 86 93"}
            width="100%"
            height={220}
            accessible={false}
          >
            {muscles.map(({ id, path }) => {
              const muscle = id as MuscleId;
              return (
                <Path
                  key={id}
                  d={path}
                  fill={ZONE_COLORS[resolveZoneForMuscleId(muscle)]}
                  fillOpacity={goals.has(muscle) ? 1 : 0.25}
                  stroke="white"
                  strokeWidth={0.14}
                />
              );
            })}
          </Svg>
        </>
      )}
    </View>
  );
}

export function PhotoComparison({ metrics }: { metrics: PeriodicMetric[] }) {
  const [older, setOlder] = useState(0);
  const [offset, setOffset] = useState(0);
  const photos = metrics
    .filter(
      (item) =>
        item.progressPhotoUrl.startsWith("https://") && Number.isFinite(Date.parse(item.loggedAt)),
    )
    .sort((a, b) => Date.parse(a.loggedAt) - Date.parse(b.loggedAt));
  const before = Math.min(older, Math.max(0, photos.length - 2));
  const after = Math.max(before + 1, photos.length - 1 - offset);
  return (
    <View style={styles.section}>
      <Text accessibilityRole="header" style={styles.rowTitle}>
        Compare progress photos
      </Text>
      {photos.length < 2 ? (
        <Body>Add two progress photos to compare them.</Body>
      ) : (
        <>
          <View style={local.row}>
            {[before, after].map((index) => (
              <View key={index} style={local.photo}>
                <Image
                  source={{ uri: photos[index].progressPhotoUrl }}
                  style={local.image}
                  cachePolicy="none"
                  contentFit="contain"
                  accessibilityLabel={index === before ? "Before photo" : "After photo"}
                />
                <Body>{new Date(photos[index].loggedAt).toLocaleDateString()}</Body>
              </View>
            ))}
          </View>
          <View style={local.row}>
            <Action
              title="Earlier before"
              variant="secondary"
              disabled={before === 0}
              onPress={() => setOlder(before - 1)}
            />
            <Action
              title="Later before"
              variant="secondary"
              disabled={before + 1 >= after}
              onPress={() => setOlder(before + 1)}
            />
            <Action
              title="Earlier after"
              variant="secondary"
              disabled={after - 1 <= before}
              onPress={() => setOffset(photos.length - after)}
            />
            <Action
              title="Later after"
              variant="secondary"
              disabled={after === photos.length - 1}
              onPress={() => setOffset(photos.length - after - 2)}
            />
          </View>
        </>
      )}
    </View>
  );
}

const local = StyleSheet.create({
  row: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  calendar: { flexDirection: "row", gap: 3 },
  week: { flex: 1, gap: 3 },
  day: { aspectRatio: 1, borderRadius: 3 },
  photo: { flex: 1 },
  image: { width: "100%", height: 160, backgroundColor: colors.border },
});
