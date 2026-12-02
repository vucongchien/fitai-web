import { useQuery } from "@tanstack/react-query";
import { router } from "expo-router";
import { useState } from "react";
import { FlatList, Pressable, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { useAuth, useClients } from "../auth/provider";
import { Action, Body, ErrorMessage, Field, Loading, styles } from "../ui/primitives";

export default function ExercisesScreen() {
  const clients = useClients();
  const { sessionKey } = useAuth();
  const [keyword, setKeyword] = useState("");
  const [search, setSearch] = useState("");
  const exercises = useQuery({
    queryKey: [sessionKey, "exercises", search],
    queryFn: ({ signal }) =>
      clients.exercises.searchExercises({ keyword: search, limit: 100 }, { signal }),
  });
  return (
    <SafeAreaView style={styles.safe} edges={["bottom", "left", "right"]}>
      <FlatList
        data={exercises.data?.exercises ?? []}
        keyExtractor={(exercise) => exercise.id}
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
        ListHeaderComponent={
          <View style={styles.field}>
            <Action
              title="Build a workout"
              variant="secondary"
              onPress={() => router.push("/adhoc")}
            />
            <Field
              label="Find an exercise"
              value={keyword}
              onChangeText={setKeyword}
              returnKeyType="search"
              onSubmitEditing={() => setSearch(keyword.trim())}
            />
            <Action title="Search" onPress={() => setSearch(keyword.trim())} />
            {exercises.isPending ? <Loading label="Loading exercises…" /> : null}
            {exercises.isError ? (
              <>
                <ErrorMessage>Exercises could not be loaded. Check your connection.</ErrorMessage>
                <Action
                  title="Retry"
                  onPress={() => {
                    void exercises.refetch();
                  }}
                />
              </>
            ) : null}
          </View>
        }
        ListEmptyComponent={
          !exercises.isPending && !exercises.isError ? (
            <Body>No exercises match this search. Try another name.</Body>
          ) : null
        }
        renderItem={({ item }) => (
          <Pressable
            style={styles.row}
            accessibilityRole="button"
            accessibilityLabel={`Start ${item.name}`}
            onPress={() =>
              router.push({
                pathname: "/workout/[exerciseId]",
                params: { exerciseId: item.id },
              })
            }
          >
            <Text style={styles.rowTitle}>{item.name}</Text>
            <Body>Manual logging</Body>
          </Pressable>
        )}
      />
    </SafeAreaView>
  );
}
