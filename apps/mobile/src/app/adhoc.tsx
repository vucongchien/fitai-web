import {
  ExerciseMeasurementType,
  type ExerciseInfo,
} from "@fitai/contracts/contracts/supporting/exercise/v1/message/exercise_messages_pb";
import { useInfiniteQuery } from "@tanstack/react-query";
import { router } from "expo-router";
import { useState } from "react";
import { View } from "react-native";

import { useAccountWrite } from "../api/use-account-write";
import { useAuth, useClients } from "../auth/provider";
import { Choice } from "../ui/choice";
import { ListScreen } from "../ui/list-screen";
import { Action, Body, ErrorMessage, Field, Loading } from "../ui/primitives";
import {
  adhocPrescription,
  confirmedAdhocPlan,
  moveExercise,
  prescriptionFields,
  type AdhocValues,
} from "../workout/adhoc-model";
import { PrescriptionFields } from "../workout/prescription-fields";

export default function AdhocScreen() {
  const clients = useClients();
  const { userId, sessionKey } = useAuth();
  const write = useAccountWrite();
  const [input, setInput] = useState("");
  const [search, setSearch] = useState("");
  const [selected, setSelected] = useState<ExerciseInfo[]>([]);
  const [values, setValues] = useState<Record<string, AdhocValues>>({});
  const [editing, setEditing] = useState<string>();
  const [error, setError] = useState("");
  const catalog = useInfiniteQuery({
    queryKey: [sessionKey, "adhoc-exercises", search],
    initialPageParam: 0,
    queryFn: ({ signal, pageParam }) =>
      clients.exercises.searchExercises(
        {
          keyword: search,
          limit: 20,
          offset: pageParam,
        },
        { signal },
      ),
    getNextPageParam: (page, _pages, offset) =>
      page.exercises.length && offset + page.exercises.length < page.totalCount
        ? offset + page.exercises.length
        : undefined,
  });
  function create() {
    try {
      const request = adhocPrescription(selected, values);
      setError("");
      void write.run(
        async (signal) =>
          confirmedAdhocPlan(
            await clients.coaching.createAdhocSessionPlan(request, { signal }),
            userId,
          ),
        (plan) =>
          router.replace({ pathname: "/plan/[planId]", params: { planId: plan.sessionPlanId } }),
      );
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Check your selected exercises.");
    }
  }
  return (
    <ListScreen
      title="Build a workout"
      data={Array.from(
        new Map(
          (catalog.data?.pages.flatMap((page) => page.exercises) ?? []).map((exercise) => [
            exercise.id,
            exercise,
          ]),
        ).values(),
      )}
      keyExtractor={(item) => item.id}
      renderItem={({ item }) => (
        <Choice
          label={item.name}
          selected={selected.some((exercise) => exercise.id === item.id)}
          onPress={() => {
            if (!write.locked)
              setSelected((current) =>
                current.some((exercise) => exercise.id === item.id)
                  ? current.filter((exercise) => exercise.id !== item.id)
                  : [...current, item],
              );
          }}
        />
      )}
      ListEmptyComponent={
        !catalog.isPending && !catalog.isError ? <Body>No exercises match this search.</Body> : null
      }
      ListFooterComponent={
        catalog.hasNextPage ? (
          <Action
            title="More exercises"
            variant="secondary"
            disabled={catalog.isFetchingNextPage}
            onPress={() => {
              void catalog.fetchNextPage();
            }}
          />
        ) : null
      }
    >
      <Action
        title="Ask your coach for a workout"
        variant="secondary"
        onPress={() => router.push("/adhoc-ai")}
      />
      <Body>
        Choose exercises for repetitions or timed sets. Review the server's prescription before
        starting; your saved safety constraints still apply.
      </Body>
      <Field
        label="Search exercises"
        value={input}
        onChangeText={setInput}
        returnKeyType="search"
        onSubmitEditing={() => setSearch(input.trim())}
      />
      <Action title="Search" variant="secondary" onPress={() => setSearch(input.trim())} />
      <Body>{selected.length} exercises selected</Body>
      {selected.map((exercise, index) => (
        <View key={exercise.id}>
          <Body>
            {index + 1}. {exercise.name}
          </Body>
          <Action
            title={`Move ${exercise.name} up`}
            variant="secondary"
            disabled={write.locked || index === 0}
            onPress={() => setSelected((current) => moveExercise(current, index, -1))}
          />
          <Action
            title={`Move ${exercise.name} down`}
            variant="secondary"
            disabled={write.locked || index === selected.length - 1}
            onPress={() => setSelected((current) => moveExercise(current, index, 1))}
          />
          <Action
            title={editing === exercise.id ? "Done editing" : `Edit ${exercise.name}`}
            variant="secondary"
            disabled={write.locked}
            onPress={() => setEditing(editing === exercise.id ? undefined : exercise.id)}
          />
          {editing === exercise.id ? (
            <>
              <Body>Leave any field blank to use the workout defaults.</Body>
              <PrescriptionFields
                fields={prescriptionFields(
                  exercise.measurementType === ExerciseMeasurementType.DURATION,
                )}
                disabled={write.locked}
                value={(field) => values[exercise.id]?.[field] ?? ""}
                onChange={(field, value) =>
                  setValues((current) => ({
                    ...current,
                    [exercise.id]: { ...current[exercise.id], [field]: value },
                  }))
                }
              />
            </>
          ) : null}
          <Action
            title={`Remove ${exercise.name}`}
            variant="secondary"
            disabled={write.locked}
            onPress={() =>
              setSelected((current) => current.filter((item) => item.id !== exercise.id))
            }
          />
        </View>
      ))}
      {error || write.error ? <ErrorMessage>{error || write.error}</ErrorMessage> : null}
      <Action
        title={write.pending ? "Preparing workout…" : "Review workout"}
        disabled={write.locked || !selected.length}
        onPress={create}
      />
      {write.uncertain ? (
        <Body>
          A plan may have been created. This request will not be sent again automatically.
        </Body>
      ) : null}
      {catalog.isPending ? <Loading label="Loading exercises…" /> : null}
      {catalog.isError ? (
        <>
          <ErrorMessage>The exercise list could not be loaded.</ErrorMessage>
          <Action
            title="Retry exercises"
            onPress={() => {
              void catalog.refetch();
            }}
          />
        </>
      ) : null}
    </ListScreen>
  );
}
