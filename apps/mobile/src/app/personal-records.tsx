import { timestampDate } from "@bufbuild/protobuf/wkt";
import type { PersonalRecord } from "@fitai/contracts/contracts/core/workout_execution/v1/message/workout_execution_messages_pb";
import { useQuery } from "@tanstack/react-query";
import { router } from "expo-router";
import { FlatList, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { useAuth, useClients } from "../auth/provider";
import { Action, Body, ErrorMessage, Loading, styles } from "../ui/primitives";

function RecordRow({ record }: { record: PersonalRecord }) {
  const clients = useClients();
  const { sessionKey } = useAuth();
  const exercise = useQuery({
    queryKey: [sessionKey, "exercise", record.exerciseId],
    queryFn: ({ signal }) => clients.exercises.getExercise({ id: record.exerciseId }, { signal }),
  });
  const name =
    exercise.data?.exercise?.id === record.exerciseId ? exercise.data.exercise.name : undefined;
  const date = record.achievedAt ? timestampDate(record.achievedAt) : undefined;
  return (
    <View style={styles.row}>
      <Text style={styles.rowTitle}>
        {name ||
          (exercise.isPending ? "Loading exercise…" : `Exercise ${record.exerciseId.slice(0, 8)}`)}
      </Text>
      <Body>
        {record.weight.toLocaleString()} kg × {record.reps} reps
      </Body>
      {record.oneRepMax > 0 ? (
        <Body>
          Estimated 1RM {record.oneRepMax.toLocaleString(undefined, { maximumFractionDigits: 1 })}{" "}
          kg
        </Body>
      ) : null}
      {date && Number.isFinite(date.getTime()) ? <Body>{date.toLocaleDateString()}</Body> : null}
      {name ? (
        <Action
          title={`View ${name}`}
          variant="secondary"
          onPress={() =>
            router.push({
              pathname: "/workout/[exerciseId]",
              params: { exerciseId: record.exerciseId },
            })
          }
        />
      ) : null}
    </View>
  );
}

export default function PersonalRecordsScreen() {
  const clients = useClients();
  const { sessionKey } = useAuth();
  const records = useQuery({
    queryKey: [sessionKey, "personal-records"],
    queryFn: ({ signal }) => clients.workouts.getPersonalRecords({}, { signal }),
  });
  const items = records.data?.records.filter((record) => record.exerciseId) ?? [];
  return (
    <SafeAreaView style={styles.safe} edges={["left", "right", "bottom"]}>
      <FlatList
        data={[...new Map(items.map((item) => [item.exerciseId, item])).values()]}
        keyExtractor={(record) => record.exerciseId}
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        onRefresh={() => {
          void records.refetch();
        }}
        refreshing={records.isRefetching}
        ListHeaderComponent={
          <View style={styles.section}>
            <Text style={styles.title} accessibilityRole="header">
              Personal records
            </Text>
            {records.isPending ? (
              <Loading label="Loading personal records…" />
            ) : records.isError ? (
              <>
                <ErrorMessage>Could not load personal records.</ErrorMessage>
                <Action
                  title="Retry personal records"
                  onPress={() => {
                    void records.refetch();
                  }}
                />
              </>
            ) : items.length === 0 ? (
              <Body>No personal records yet.</Body>
            ) : null}
          </View>
        }
        renderItem={({ item }) => <RecordRow record={item} />}
      />
    </SafeAreaView>
  );
}
