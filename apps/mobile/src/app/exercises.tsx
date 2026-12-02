import type { SearchExercisesRequest } from "@fitai/contracts/contracts/supporting/exercise/v1/message/exercise_messages_pb";
import { useInfiniteQuery } from "@tanstack/react-query";
import { router } from "expo-router";
import { useState } from "react";
import { FlatList, Pressable, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import {
  CATEGORY_OPTIONS,
  EQUIPMENT_OPTIONS,
  LEVEL_OPTIONS,
  MUSCLE_GROUP_OPTIONS,
  equipmentLabel,
  levelLabel,
  muscleGroupLabel,
} from "../../../../src/shared/lib/taxonomy";
import { useAuth, useClients } from "../auth/provider";
import { Choice, Choices } from "../ui/choice";
import { Action, Body, ErrorMessage, Field, Loading, styles } from "../ui/primitives";

type Filters = Pick<
  SearchExercisesRequest,
  "primaryMuscles" | "equipment" | "levels" | "categories" | "hasAiSupported"
>;
const emptyFilters: Filters = { primaryMuscles: [], equipment: [], levels: [], categories: [] };

function Facet<T extends number>({
  title,
  options,
  selected,
  onChange,
}: {
  title: string;
  options: { value: T; label: string }[];
  selected: T[];
  onChange: (value: T[]) => void;
}) {
  return (
    <Choices title={title}>
      {options.map(({ value, label }) => (
        <Choice
          key={value}
          label={label}
          selected={selected.includes(value)}
          onPress={() =>
            onChange(
              selected.includes(value)
                ? selected.filter((item) => item !== value)
                : [...selected, value],
            )
          }
        />
      ))}
    </Choices>
  );
}

export default function ExercisesScreen() {
  const clients = useClients();
  const { sessionKey } = useAuth();
  const [keyword, setKeyword] = useState("");
  const [search, setSearch] = useState("");
  const [filters, setFilters] = useState(emptyFilters);
  const [filtering, setFiltering] = useState(false);
  const exercises = useInfiniteQuery({
    queryKey: [sessionKey, "exercises", search, filters],
    initialPageParam: 0,
    queryFn: ({ signal, pageParam }) =>
      clients.exercises.searchExercises(
        { ...filters, keyword: search, limit: 30, offset: pageParam },
        { signal },
      ),
    getNextPageParam: (page, _pages, offset) =>
      page.exercises.length && offset + page.exercises.length < page.totalCount
        ? offset + page.exercises.length
        : undefined,
  });
  const items = [
    ...new Map(
      exercises.data?.pages.flatMap((page) =>
        page.exercises.map((item) => [item.id, item] as const),
      ),
    ).values(),
  ];
  return (
    <SafeAreaView style={styles.safe} edges={["bottom", "left", "right"]}>
      <FlatList
        data={items}
        keyExtractor={(exercise) => exercise.id}
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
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
            <Action
              title={filtering ? "Hide filters" : "Filter exercises"}
              variant="secondary"
              onPress={() => setFiltering(!filtering)}
            />
            {filtering ? (
              <>
                <Facet
                  title="Target muscle"
                  options={MUSCLE_GROUP_OPTIONS}
                  selected={filters.primaryMuscles}
                  onChange={(primaryMuscles) => setFilters({ ...filters, primaryMuscles })}
                />
                <Facet
                  title="Equipment"
                  options={EQUIPMENT_OPTIONS}
                  selected={filters.equipment}
                  onChange={(equipment) => setFilters({ ...filters, equipment })}
                />
                <Facet
                  title="Level"
                  options={LEVEL_OPTIONS}
                  selected={filters.levels}
                  onChange={(levels) => setFilters({ ...filters, levels })}
                />
                <Facet
                  title="Category"
                  options={CATEGORY_OPTIONS}
                  selected={filters.categories}
                  onChange={(categories) => setFilters({ ...filters, categories })}
                />
                <Choice
                  label="Camera coaching available"
                  selected={!!filters.hasAiSupported}
                  onPress={() =>
                    setFilters({
                      ...filters,
                      hasAiSupported: filters.hasAiSupported ? undefined : true,
                    })
                  }
                />
                <Action
                  title="Clear filters"
                  variant="secondary"
                  onPress={() => setFilters(emptyFilters)}
                />
              </>
            ) : null}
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
            <Body>No exercises match your search and filters.</Body>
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
            <Body>
              {[
                muscleGroupLabel(item.primaryMuscle),
                equipmentLabel(item.equipment),
                levelLabel(item.level),
              ]
                .filter(Boolean)
                .join(" · ") || "Exercise details"}
            </Body>
          </Pressable>
        )}
        ListFooterComponent={
          exercises.hasNextPage ? (
            <Action
              title={exercises.isFetchingNextPage ? "Loading exercises…" : "More exercises"}
              variant="secondary"
              disabled={exercises.isFetchingNextPage}
              onPress={() => {
                void exercises.fetchNextPage();
              }}
            />
          ) : null
        }
      />
    </SafeAreaView>
  );
}
