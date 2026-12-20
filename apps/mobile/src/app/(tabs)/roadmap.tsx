import {
  RoadmapPhase,
  SessionPlanStatus,
} from "@fitai/contracts/contracts/core/coaching/v1/message/coaching_messages_pb";
import { adaptRoadmapPageData } from "@fitai/shared/roadmap/roadmap-page.mapper";
import { useQuery } from "@tanstack/react-query";
import { router } from "expo-router";
import { CalendarRange, ChevronDown, ChevronUp, Dumbbell } from "lucide-react-native";
import { useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";

import { mobileKeys } from "../../api/query-keys";
import { optionalResult } from "../../api/read-result";
import { useAuth, useClients } from "../../auth/provider";
import { Prescription } from "../../profile/prescription";
import { RoadmapExport } from "../../roadmap/roadmap-export";
import { ListScreen } from "../../ui/list-screen";
import { ArenaEntry, NavigationRow } from "../../ui/navigation";
import {
  Action,
  Body,
  colors,
  ErrorMessage,
  Loading,
  SectionHeading,
  styles,
} from "../../ui/primitives";
import { radius, space } from "../../ui/theme";

export default function RoadmapScreen() {
  const clients = useClients();
  const { sessionKey } = useAuth();
  const [expanded, setExpanded] = useState<string>();
  const plan = useQuery({
    queryKey: mobileKeys.roadmapDetail(sessionKey),
    queryFn: ({ signal }) =>
      optionalResult(() => clients.coaching.getActiveRoadmap({}, { signal })),
  });
  const roadmap = plan.data?.roadmap;
  const weekInfo = roadmap ? adaptRoadmapPageData(roadmap) : undefined;
  const sessions =
    roadmap?.weekPlans.flatMap((week) =>
      week.dayPlans.flatMap((day) => day.sessionPlans.map((session) => ({ week, day, session }))),
    ) ?? [];
  const current = sessions.filter(({ week }) => week.weekNumber === weekInfo?.activeWeek);
  const completed = current.filter(
    ({ session }) => session.status === SessionPlanStatus.COMPLETED,
  ).length;
  return (
    <ListScreen
      title="Workout"
      description="What you have completed, and what the four-week route holds next."
      data={sessions}
      keyExtractor={({ session }) => session.sessionPlanId}
      ListFooterComponent={
        <View style={styles.section}>
          <NavigationRow title="See all four weeks" icon={CalendarRange} href="/schedule" />
          <Action
            title="Ask your coach for a workout"
            variant="secondary"
            onPress={() => router.push("/adhoc-ai")}
          />
        </View>
      }
      ListEmptyComponent={
        !plan.isPending && !plan.isError && plan.data?.roadmap ? (
          <Body>No scheduled sessions in this plan yet.</Body>
        ) : null
      }
      renderItem={({ item: { week, day, session } }) => (
        <View style={styles.panel}>
          <Pressable
            accessibilityRole="button"
            accessibilityState={{ expanded: expanded === session.sessionPlanId }}
            onPress={() =>
              setExpanded(expanded === session.sessionPlanId ? undefined : session.sessionPlanId)
            }
            style={({ pressed }) => [local.session, pressed && local.pressed]}
          >
            <View style={local.sessionCopy}>
              <Text style={styles.label}>
                {session.targetMuscleGroups.join(", ").toLowerCase().replaceAll("_", " ") ||
                  "Training session"}
              </Text>
              <Body>
                Week {week.weekNumber} ·{" "}
                {day.scheduledDate
                  ? `${day.scheduledDate.day}/${day.scheduledDate.month}/${day.scheduledDate.year}`
                  : "Date pending"}{" "}
                {session.slotTime}
              </Body>
              <Body>
                {SessionPlanStatus[session.status]?.toLowerCase().replaceAll("_", " ")} ·{" "}
                {session.estimatedDurationMinutes > 0 &&
                  `${session.estimatedDurationMinutes} min · `}
                {RoadmapPhase[week.phase]?.toLowerCase().replaceAll("_", " ")}
              </Body>
            </View>
            {expanded === session.sessionPlanId ? (
              <ChevronUp size={18} color={colors.muted} />
            ) : (
              <ChevronDown size={18} color={colors.muted} />
            )}
          </Pressable>
          {expanded === session.sessionPlanId ? (
            <>
              {session.reasoning ? <Body>{session.reasoning}</Body> : null}
              <Prescription prescription={session.prescription} />
              <Action
                title="Open session"
                onPress={() =>
                  router.push({
                    pathname: "/plan/[planId]",
                    params: { planId: session.sessionPlanId },
                  })
                }
              />
            </>
          ) : null}
        </View>
      )}
    >
      {weekInfo ? (
        <View style={local.metric}>
          <View style={local.metricIcon}>
            <Dumbbell size={28} color={colors.blue} strokeWidth={1.8} />
          </View>
          <Text style={styles.title}>{current.length}</Text>
          <Body>
            {completed} completed · {current.length} planned this week
          </Body>
        </View>
      ) : null}
      <ArenaEntry />
      {plan.isPending ? (
        <Loading label="Loading your plan…" />
      ) : plan.isError ? (
        <>
          <ErrorMessage>Your plan could not be loaded.</ErrorMessage>
          <Action
            title="Retry"
            variant="secondary"
            onPress={() => {
              void plan.refetch();
            }}
          />
        </>
      ) : weekInfo && roadmap ? (
        <>
          <SectionHeading
            title={`Week ${weekInfo.activeWeek}`}
            description={weekInfo.currentWeekDateRange}
          />
          <RoadmapExport key={sessionKey} roadmap={roadmap} />
        </>
      ) : (
        <Body>Your coach plan is not ready yet. Check its status from home.</Body>
      )}
      <Action title="Build a workout" variant="quiet" onPress={() => router.push("/adhoc")} />
    </ListScreen>
  );
}

const local = StyleSheet.create({
  metric: { alignItems: "center", gap: space.sm, paddingVertical: space.sm },
  metricIcon: {
    width: 72,
    height: 72,
    borderRadius: radius.round,
    borderWidth: 4,
    borderColor: colors.blueSoft,
    alignItems: "center",
    justifyContent: "center",
  },
  session: { minHeight: 48, flexDirection: "row", alignItems: "center", gap: space.compact },
  sessionCopy: { flex: 1, gap: space.xs },
  pressed: { opacity: 0.75 },
});
