import { Code, ConnectError } from "@connectrpc/connect";
import type { GetUserAllergiesResponse } from "@fitai/contracts/contracts/core/nutrition/v1/message/nutrition_messages_pb";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { Text } from "react-native";

import { optionalResult } from "../api/read-result";
import { useAccountWrite } from "../api/use-account-write";
import { useAuth, useClients } from "../auth/provider";
import { mealTypes, titleCase, type MealType } from "../nutrition/model";
import { Action, Body, ErrorMessage, Field, Loading, Screen, styles } from "../ui/primitives";

function AllergiesForm({ data }: { data: GetUserAllergiesResponse }) {
  const clients = useClients();
  const { sessionKey } = useAuth();
  const cache = useQueryClient();
  const write = useAccountWrite();
  const [text, setText] = useState(data.allergies.join(", "));
  const [saved, setSaved] = useState<string[]>();
  function save() {
    const allergies = [
      ...new Set(
        text
          .split(",")
          .map((item) => item.trim())
          .filter(Boolean),
      ),
    ];
    void write.run(
      (signal) => clients.nutrition.updateUserAllergies({ allergies }, { signal }),
      (response) => {
        setSaved(response.allergies);
        setText(response.allergies.join(", "));
        void cache.invalidateQueries({ queryKey: [sessionKey, "nutrition"] });
      },
    );
  }
  return (
    <>
      <Field
        label="Food allergies (comma separated)"
        value={text}
        onChangeText={setText}
        editable={!write.locked}
        maxLength={1000}
      />
      <Body>Saving an empty list removes your saved food allergies.</Body>
      {saved ? <Body>Saved allergies: {saved.length ? saved.join(", ") : "None"}.</Body> : null}
      {write.error ? <ErrorMessage>{write.error}</ErrorMessage> : null}
      <Action
        title={write.pending ? "Saving allergies…" : "Save allergies"}
        disabled={write.locked}
        onPress={save}
      />
    </>
  );
}

function MealTimes() {
  const clients = useClients();
  const { sessionKey, accountSignal } = useAuth();
  const cache = useQueryClient();
  const write = useAccountWrite();
  const [times, setTimes] = useState<Partial<Record<MealType, string>>>({});
  const [error, setError] = useState("");
  const [saved, setSaved] = useState("");
  const scheduleKey = [sessionKey, "nutrition", "meal-schedule"];
  const schedule = useQuery({
    queryKey: scheduleKey,
    queryFn: ({ signal }) => clients.nutrition.getMealSchedule({}, { signal }),
    retry: (count, cause) => ConnectError.from(cause).code !== Code.Unimplemented && count < 1,
  });
  const confirmedTimes = new Map(
    schedule.data?.schedules.map((item) => [item.mealType, item.scheduledTime]),
  );
  const legacy = schedule.isError && ConnectError.from(schedule.error).code === Code.Unimplemented;
  function save() {
    const schedules = mealTypes
      .filter((type) => times[type]?.trim())
      .map((type) => ({ mealType: type, scheduledTime: times[type]!.trim() }));
    if (
      !schedules.length ||
      schedules.some((item) => !/^([01]\d|2[0-3]):[0-5]\d$/.test(item.scheduledTime))
    ) {
      setError("Enter at least one valid time in HH:mm format.");
      return;
    }
    setError("");
    void write.run(
      async (signal) => {
        const response = await clients.nutrition.updateMealSchedule({ schedules }, { signal });
        if (
          !response.success ||
          schedules.some(
            (wanted) =>
              !response.schedules.some(
                (saved) =>
                  saved.mealType === wanted.mealType &&
                  saved.scheduledTime === wanted.scheduledTime,
              ),
          )
        )
          throw new ConnectError("Meal times were not confirmed.", Code.Unknown);
        return response;
      },
      (response) => {
        cache.setQueryData(scheduleKey, { schedules: response.schedules });
        setTimes({});
        setSaved(
          response.schedules
            .map((item) => `${titleCase(item.mealType)} ${item.scheduledTime}`)
            .join(" · "),
        );
      },
    );
  }
  return (
    <>
      <Text accessibilityRole="header" style={styles.rowTitle}>
        Meal times
      </Text>
      {schedule.isPending ? (
        <Loading label="Loading meal times…" />
      ) : schedule.isError ? (
        <>
          <ErrorMessage>
            {legacy
              ? "This server cannot display saved meal times yet."
              : "Could not load saved meal times."}
          </ErrorMessage>
          {!legacy ? (
            <Action
              title="Retry meal times"
              variant="secondary"
              onPress={() => {
                void schedule.refetch();
              }}
            />
          ) : null}
        </>
      ) : null}
      <Body>Blank fields keep their saved time.</Body>
      {mealTypes.map((type) => (
        <Field
          key={type}
          label={`${titleCase(type)} (HH:mm)`}
          value={times[type] ?? confirmedTimes.get(type) ?? ""}
          onChangeText={(value) => setTimes({ ...times, [type]: value })}
          editable={!write.locked && !schedule.isPending}
          maxLength={5}
        />
      ))}
      {saved ? <Body>Saved: {saved}</Body> : null}
      {error || write.error ? <ErrorMessage>{error || write.error}</ErrorMessage> : null}
      <Action
        title={write.pending ? "Saving times…" : "Save meal times"}
        disabled={
          write.locked || schedule.isPending || !Object.values(times).some((value) => value.trim())
        }
        onPress={save}
      />
      {write.uncertain && !legacy ? (
        <Action
          title="Use latest meal times from server"
          variant="secondary"
          disabled={schedule.isFetching}
          onPress={() => {
            void schedule.refetch().then((result) => {
              if (result.isSuccess && !accountSignal?.aborted) {
                setTimes({});
                write.resetAfterReview();
              }
            });
          }}
        />
      ) : null}
    </>
  );
}

export default function NutritionPreferencesScreen() {
  const clients = useClients();
  const { sessionKey } = useAuth();
  const allergies = useQuery({
    queryKey: [sessionKey, "nutrition", "allergies"],
    queryFn: ({ signal }) => clients.nutrition.getUserAllergies({}, { signal }),
  });
  const insight = useQuery({
    queryKey: [sessionKey, "nutrition", "insight"],
    queryFn: ({ signal }) =>
      optionalResult(() => clients.nutrition.getNutritionInsight({}, { signal })),
  });
  return (
    <Screen title="Your food, your way.">
      <Text accessibilityRole="header" style={styles.rowTitle}>
        Food allergies
      </Text>
      {allergies.isPending ? (
        <Loading label="Loading food allergies…" />
      ) : allergies.isError ? (
        <>
          <ErrorMessage>Could not load food allergies.</ErrorMessage>
          <Action
            title="Retry allergies"
            onPress={() => {
              void allergies.refetch();
            }}
          />
        </>
      ) : (
        <AllergiesForm key={sessionKey} data={allergies.data} />
      )}
      <MealTimes key={`times:${sessionKey}`} />
      <Text accessibilityRole="header" style={styles.rowTitle}>
        Weekly insight
      </Text>
      {insight.isPending ? (
        <Loading label="Loading your weekly insight…" />
      ) : insight.isError ? (
        <>
          <ErrorMessage>Could not load your insight.</ErrorMessage>
          <Action
            title="Retry insight"
            onPress={() => {
              void insight.refetch();
            }}
          />
        </>
      ) : !insight.data ? (
        <Body>No weekly insight yet. Keep logging your meals.</Body>
      ) : (
        <>
          <Body>
            {insight.data.startDate} – {insight.data.endDate} · Score {insight.data.overallScore}
          </Body>
          <Body>{insight.data.summary}</Body>
          {insight.data.predictedCookingStyle ? (
            <Body>{insight.data.predictedCookingStyle}</Body>
          ) : null}
          {insight.data.preferredIngredients.length ? (
            <Body>Preferred ingredients: {insight.data.preferredIngredients.join(", ")}</Body>
          ) : null}
          {insight.data.improvementAreas.map((item, index) => (
            <Body key={index}>{item.suggestion}</Body>
          ))}
        </>
      )}
    </Screen>
  );
}
