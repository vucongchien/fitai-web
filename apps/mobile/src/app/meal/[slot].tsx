import type { MealOption } from "@fitai/contracts/contracts/core/nutrition/v1/message/nutrition_messages_pb";
import { useQuery } from "@tanstack/react-query";
import { router, useLocalSearchParams } from "expo-router";
import { useState } from "react";
import { Text, View } from "react-native";

import { useAuth, useClients } from "../../auth/provider";
import { LogMeal } from "../../nutrition/log-meal";
import {
  mealOptions,
  mealsForSlot,
  mealType,
  recentDays,
  titleCase,
  type MealType,
} from "../../nutrition/model";
import { historyQuery, menuQuery } from "../../nutrition/queries";
import { useToday } from "../../nutrition/today";
import { Action, Body, ErrorMessage, Loading, Screen, styles } from "../../ui/primitives";

export default function MealScreen() {
  const { slot } = useLocalSearchParams<{ slot: string }>();
  const type = mealType(slot);
  if (!type)
    return (
      <Screen title="Meal unavailable">
        <Body>Choose a meal from Nutrition.</Body>
      </Screen>
    );
  return <MealDetail key={type} type={type} />;
}

function MealDetail({ type }: { type: MealType }) {
  const clients = useClients();
  const { sessionKey } = useAuth();
  const day = useToday();
  const [entry, setEntry] = useState<{ day: string; option?: MealOption }>();
  const menu = useQuery(menuQuery(clients, sessionKey, day));
  const history = useQuery(
    historyQuery(clients, sessionKey, recentDays(7, new Date(`${day}T00:00:00Z`))),
  );
  const options = mealOptions(menu.data?.meals, type);
  const meals = mealsForSlot(history.data?.meals ?? [], type);
  const name = titleCase(type);

  if (entry?.day === day)
    return (
      <Screen key="entry" title={`Log ${name.toLowerCase()}`}>
        <LogMeal day={day} option={entry.option} type={type} />
        <Action
          title={`Back to ${name.toLowerCase()}`}
          variant="secondary"
          onPress={() => setEntry(undefined)}
        />
      </Screen>
    );

  return (
    <Screen key="details" title={name}>
      <Action title="Log a custom meal" onPress={() => setEntry({ day })} />
      <Text accessibilityRole="header" style={styles.rowTitle}>
        Today’s options
      </Text>
      {menu.isPending ? (
        <Loading label="Loading menu…" />
      ) : menu.isError ? (
        <>
          <ErrorMessage>Could not load these meal options.</ErrorMessage>
          <Action
            title="Retry menu"
            variant="secondary"
            onPress={() => {
              void menu.refetch();
            }}
          />
        </>
      ) : options.length ? (
        options.map((option, index) => (
          <View key={`${option.mealName}:${index}`} style={styles.row}>
            <Text style={styles.rowTitle}>{option.mealName}</Text>
            <Body>
              {Math.round(option.calories)} kcal · {Math.round(option.protein)} g protein ·{" "}
              {Math.round(option.carbs)} g carbs · {Math.round(option.fat)} g fat
            </Body>
            {option.description ? <Body>{option.description}</Body> : null}
            {option.recipeSteps.map((step, stepNumber) => (
              <Body key={stepNumber}>
                {stepNumber + 1}. {step}
              </Body>
            ))}
            <Action
              title={`Log ${option.mealName}`}
              variant="secondary"
              onPress={() => setEntry({ day, option })}
            />
          </View>
        ))
      ) : (
        <Body>No menu options for this meal today.</Body>
      )}
      <Text accessibilityRole="header" style={styles.rowTitle}>
        Last 7 days (UTC)
      </Text>
      {history.isPending ? (
        <Loading label="Loading recorded meals…" />
      ) : history.isError ? (
        <>
          <ErrorMessage>Could not load recorded meals.</ErrorMessage>
          <Action
            title="Retry recorded meals"
            variant="secondary"
            onPress={() => {
              void history.refetch();
            }}
          />
        </>
      ) : meals.length ? (
        meals.slice(0, 12).map((meal) => (
          <View key={meal.mealLogId} style={styles.row}>
            <Text style={styles.rowTitle}>{meal.mealName}</Text>
            <Body>
              {meal.loggedAt.slice(0, 10)} · {Math.round(meal.calories)} kcal
            </Body>
          </View>
        ))
      ) : (
        <Body>No meals recorded for this slot in the last 7 days.</Body>
      )}
      <Action
        title="Open meal history"
        variant="secondary"
        onPress={() => router.push("/nutrition-history")}
      />
    </Screen>
  );
}
