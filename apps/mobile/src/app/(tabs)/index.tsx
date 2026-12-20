import { SessionPlanStatus } from "@fitai/contracts/contracts/core/coaching/v1/message/coaching_messages_pb";
import { useQuery } from "@tanstack/react-query";
import { router } from "expo-router";
import {
  ArrowRight,
  CalendarDays,
  Check,
  ChevronRight,
  Dumbbell,
  Salad,
  Sparkles,
  TrendingUp,
} from "lucide-react-native";
import { Pressable, StyleSheet, Text, View } from "react-native";

import { mobileKeys } from "../../api/query-keys";
import { optionalResult } from "../../api/read-result";
import { useAuth, useClients } from "../../auth/provider";
import { scheduledToday } from "../../home/model";
import { useCurrentMinute } from "../../home/use-current-minute";
import { CoachStatus } from "../../profile/coach-status";
import { profileQuery } from "../../profile/queries";
import { ArenaEntry, NavigationRow } from "../../ui/navigation";
import {
  Action,
  Body,
  colors,
  ErrorMessage,
  fonts,
  Loading,
  Screen,
  styles,
} from "../../ui/primitives";
import { ActiveWorkout } from "../../workout/active-workout";

export default function TodayScreen() {
  const clients = useClients();
  const { sessionKey } = useAuth();
  const now = useCurrentMinute();
  const profile = useQuery(profileQuery(clients, sessionKey));
  const plan = useQuery({
    queryKey: mobileKeys.roadmapDetail(sessionKey),
    queryFn: ({ signal }) =>
      optionalResult(() => clients.coaching.getActiveRoadmap({}, { signal })),
  });
  const sessions = scheduledToday(plan.data?.roadmap, profile.data?.timezone ?? "UTC", now);
  return (
    <Screen title="Today">
      <ActiveWorkout />
      <CoachStatus />
      <ArenaEntry />
      <View style={home.section}>
        <View style={home.sectionHeader}>
          <Text accessibilityRole="header" style={styles.rowTitle}>
            Today's Schedule
          </Text>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Full schedule"
            style={home.calendar}
            onPress={() => router.push("/schedule")}
          >
            <CalendarDays size={20} color={colors.muted} />
          </Pressable>
        </View>
        {plan.isPending ? (
          <Loading label="Loading today's schedule…" />
        ) : plan.isError ? (
          <>
            <ErrorMessage>Your schedule could not be loaded.</ErrorMessage>
            <Action
              title="Retry schedule"
              variant="secondary"
              onPress={() => {
                void plan.refetch();
              }}
            />
          </>
        ) : !plan.data?.roadmap ? (
          <Body>Your sessions will show here once your plan is ready.</Body>
        ) : sessions.length ? (
          sessions.map((session, index) => {
            const completed = session.status === SessionPlanStatus.COMPLETED;
            return (
              <Pressable
                key={session.sessionPlanId}
                accessibilityRole="button"
                style={home.timelineRow}
                onPress={() =>
                  router.push({
                    pathname: "/plan/[planId]",
                    params: { planId: session.sessionPlanId },
                  })
                }
              >
                <View style={home.markerColumn}>
                  {index < sessions.length - 1 ? <View style={home.line} /> : null}
                  <View style={[home.marker, completed && home.complete]}>
                    {completed ? (
                      <Check size={18} color={colors.green} />
                    ) : (
                      <Dumbbell size={18} color={colors.blue} />
                    )}
                  </View>
                </View>
                <Text style={home.time}>{session.slotTime || "—"}</Text>
                <View style={home.sessionCopy}>
                  <Text style={home.sessionTitle}>
                    {session.targetMuscleGroups.join(", ").replaceAll("_", " ") ||
                      "Training session"}
                  </Text>
                  <Text style={home.caption}>
                    {session.estimatedDurationMinutes > 0 &&
                      `${session.estimatedDurationMinutes} min · `}
                    {SessionPlanStatus[session.status]?.toLowerCase().replaceAll("_", " ")}
                  </Text>
                </View>
                <ChevronRight size={18} color={colors.muted} />
              </Pressable>
            );
          })
        ) : (
          <View style={home.empty}>
            <View style={home.emptyIcon}>
              <Sparkles size={22} color={colors.blue} />
            </View>
            <Text style={home.sessionTitle}>Rest Day &amp; Active Recovery</Text>
            <Body>
              No workouts scheduled for today. Enjoy active recovery, or review your schedule in
              Roadmap.
            </Body>
          </View>
        )}
        <Pressable
          accessibilityRole="button"
          onPress={() => router.push("/roadmap")}
          style={home.textAction}
        >
          <Text style={home.link}>Open 4-week roadmap</Text>
          <ArrowRight size={17} color={colors.blue} />
        </Pressable>
      </View>
      <View style={home.section}>
        <Text accessibilityRole="header" style={styles.rowTitle}>
          Keep moving
        </Text>
        <NavigationRow
          title="Extra workout"
          description="Browse exercises and log a session"
          icon={Dumbbell}
          href="/exercises"
        />
        <NavigationRow
          title="Today's menu"
          description="Your meals and daily nutrition"
          icon={Salad}
          href="/nutrition"
        />
        <NavigationRow
          title="Your progress"
          description="Measurements and workout history"
          icon={TrendingUp}
          href="/progress"
        />
      </View>
    </Screen>
  );
}

const home = StyleSheet.create({
  section: { borderTopWidth: 1, borderTopColor: colors.divider, paddingTop: 20, gap: 12 },
  sectionHeader: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  calendar: { minHeight: 48, minWidth: 48, alignItems: "center", justifyContent: "center" },
  timelineRow: { flexDirection: "row", alignItems: "center", minHeight: 88, gap: 10 },
  markerColumn: { width: 40, alignItems: "center", alignSelf: "stretch", justifyContent: "center" },
  line: { position: "absolute", top: "50%", bottom: -44, width: 1, backgroundColor: colors.border },
  marker: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: colors.blueSoft,
    alignItems: "center",
    justifyContent: "center",
  },
  complete: { backgroundColor: colors.greenSoft },
  time: {
    fontFamily: fonts.body,
    fontSize: 13,
    color: colors.muted,
    width: 44,
    fontVariant: ["tabular-nums"],
  },
  sessionCopy: { flex: 1, gap: 4 },
  sessionTitle: {
    fontFamily: fonts.body,
    fontSize: 16,
    lineHeight: 23,
    fontWeight: "600",
    color: colors.ink,
  },
  caption: { fontFamily: fonts.body, fontSize: 13, lineHeight: 19, color: colors.muted },
  empty: {
    padding: 20,
    gap: 10,
    alignItems: "center",
    borderWidth: 1,
    borderStyle: "dashed",
    borderColor: colors.border,
    borderRadius: 16,
  },
  emptyIcon: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: colors.blueSoft,
    alignItems: "center",
    justifyContent: "center",
  },
  textAction: { minHeight: 48, flexDirection: "row", alignItems: "center", gap: 8 },
  link: { fontFamily: fonts.body, fontSize: 15, fontWeight: "600", color: colors.blue },
});
