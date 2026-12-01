import {
  RoadmapPhase,
  SessionPlanStatus,
} from "@fitai/contracts/contracts/core/coaching/v1/message/coaching_messages_pb";
import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { FlatList, Pressable, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { optionalResult } from "../api/read-result";
import { useAuth, useClients } from "../auth/provider";
import { Action, Body, ErrorMessage, Loading, styles } from "../ui/primitives";

export default function RoadmapScreen() {
  const clients = useClients();
  const { sessionKey } = useAuth();
  const [expanded, setExpanded] = useState<string>();
  const plan = useQuery({
    queryKey: [sessionKey, "active-roadmap", "detail"],
    queryFn: ({ signal }) =>
      optionalResult(() => clients.coaching.getActiveRoadmap({}, { signal })),
  });
  const sessions =
    plan.data?.roadmap?.weekPlans.flatMap((week) =>
      week.dayPlans.flatMap((day) => day.sessionPlans.map((session) => ({ week, day, session }))),
    ) ?? [];
  return (
    <SafeAreaView style={styles.safe} edges={["left", "right", "bottom"]}>
      <FlatList
        data={sessions}
        keyExtractor={({ session }) => session.sessionPlanId}
        contentContainerStyle={styles.content}
        ListHeaderComponent={
          <>
            <Text accessibilityRole="header" style={styles.title}>
              Your training plan
            </Text>
            {plan.isPending ? (
              <Loading label="Loading your plan…" />
            ) : plan.isError ? (
              <>
                <ErrorMessage>Your plan could not be loaded.</ErrorMessage>
                <Action
                  title="Retry"
                  onPress={() => {
                    void plan.refetch();
                  }}
                />
              </>
            ) : (
              <Body>
                {plan.data?.roadmap
                  ? "Select a session to review its exercises and targets."
                  : "Your coach plan is not ready yet. Check its status from home."}
              </Body>
            )}
          </>
        }
        ListEmptyComponent={
          !plan.isPending && !plan.isError && plan.data?.roadmap ? (
            <Body>No scheduled sessions in this plan yet.</Body>
          ) : null
        }
        renderItem={({ item: { week, day, session } }) => (
          <View style={styles.row}>
            <Pressable
              accessibilityRole="button"
              accessibilityState={{ expanded: expanded === session.sessionPlanId }}
              onPress={() =>
                setExpanded(expanded === session.sessionPlanId ? undefined : session.sessionPlanId)
              }
              style={{ minHeight: 52, gap: 8 }}
            >
              <Text style={styles.rowTitle}>
                Week {week.weekNumber} ·{" "}
                {day.scheduledDate
                  ? `${day.scheduledDate.day}/${day.scheduledDate.month}/${day.scheduledDate.year}`
                  : "Date pending"}
              </Text>
              <Body>
                {session.slotTime} ·{" "}
                {SessionPlanStatus[session.status]?.toLowerCase().replaceAll("_", " ")} ·{" "}
                {session.estimatedDurationMinutes} min
              </Body>
              <Body>
                {RoadmapPhase[week.phase]?.toLowerCase().replaceAll("_", " ")} ·{" "}
                {session.targetMuscleGroups.join(", ")}
              </Body>
            </Pressable>
            {expanded === session.sessionPlanId ? (
              <>
                {session.reasoning ? <Body>{session.reasoning}</Body> : null}
                {(
                  [
                    ["Warm-up", session.prescription?.warmUps],
                    ["Main exercises", session.prescription?.mainExercises],
                    ["Cool-down", session.prescription?.coolDowns],
                  ] as const
                ).map(([title, exercises]) =>
                  exercises?.length ? (
                    <View key={title} style={styles.field}>
                      <Text style={styles.rowTitle}>{title}</Text>
                      {exercises.map((exercise, index) => (
                        <View key={`${exercise.exerciseId}:${index}`} style={styles.field}>
                          <Text style={styles.label}>{exercise.exerciseName}</Text>
                          <Body>
                            {exercise.targetSets} sets ·{" "}
                            {exercise.durationSeconds
                              ? `${exercise.durationSeconds}s`
                              : `${exercise.targetReps} reps`}
                            {exercise.targetWeight ? ` · ${exercise.targetWeight} kg` : ""}
                            {exercise.targetRpe ? ` · RPE ${exercise.targetRpe}` : ""}
                          </Body>
                          {exercise.notes ? <Body>{exercise.notes}</Body> : null}
                        </View>
                      ))}
                    </View>
                  ) : null,
                )}
              </>
            ) : null}
          </View>
        )}
      />
    </SafeAreaView>
  );
}
