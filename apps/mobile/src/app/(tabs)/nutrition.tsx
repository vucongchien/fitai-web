import { useQuery, useQueryClient } from "@tanstack/react-query";
import { History, Plus, Salad } from "lucide-react-native";
import { useState } from "react";
import { Text, View } from "react-native";

import { useAccountWrite } from "../../api/use-account-write";
import { useAuth, useClients } from "../../auth/provider";
import { DailySummary } from "../../nutrition/daily-summary";
import { LogMeal } from "../../nutrition/log-meal";
import { mealOptions, mealTypes, titleCase, type MealType } from "../../nutrition/model";
import { menuQuery, summaryQuery } from "../../nutrition/queries";
import { useToday } from "../../nutrition/today";
import { Choice, Choices } from "../../ui/choice";
import { NavigationRow } from "../../ui/navigation";
import {
  Action,
  Body,
  ErrorMessage,
  Field,
  Loading,
  Screen,
  SectionHeading,
  styles,
} from "../../ui/primitives";

export default function NutritionScreen() {
  const clients = useClients();
  const { sessionKey } = useAuth();
  const cache = useQueryClient();
  const day = useToday();
  const menu = useQuery(menuQuery(clients, sessionKey, day));
  const summary = useQuery(summaryQuery(clients, sessionKey, day));
  const write = useAccountWrite();
  const [ingredients, setIngredients] = useState("");
  const [slot, setSlot] = useState<MealType>("DINNER");
  const [entryDay, setEntryDay] = useState<string>();

  function generate(pantry: boolean) {
    void write.run(
      async (signal) => {
        if (pantry)
          await clients.nutrition.recalibratePlanWithPantry(
            {
              availableIngredients: ingredients
                .split(",")
                .map((item) => item.trim())
                .filter(Boolean),
              mealType: slot,
            },
            { signal, timeoutMs: 90_000 },
          );
        else await clients.nutrition.generateTodayMenu({}, { signal, timeoutMs: 90_000 });
      },
      () => {
        void cache.invalidateQueries({ queryKey: [sessionKey, "nutrition"] });
      },
    );
  }

  if (entryDay === day)
    return (
      <Screen key="log" title="Log a meal">
        <LogMeal day={day} />
        <Action
          title="Back to nutrition"
          variant="secondary"
          onPress={() => setEntryDay(undefined)}
        />
      </Screen>
    );

  return (
    <Screen
      key="nutrition"
      title="Nutrition"
      description="Today’s meals, measured against the plan."
    >
      {summary.isPending ? (
        <Loading label="Loading today’s totals…" />
      ) : summary.isError ? (
        <>
          <ErrorMessage>Could not load nutrition totals.</ErrorMessage>
          <Action
            title="Retry totals"
            variant="secondary"
            onPress={() => {
              void summary.refetch();
            }}
          />
        </>
      ) : summary.data ? (
        <DailySummary summary={summary.data} day={day} />
      ) : (
        <Body>No daily plan yet. Generate your menu after completing your health profile.</Body>
      )}
      <SectionHeading title="Today’s Meals" description="Scheduled menu options and logged meals" />
      {menu.isPending ? (
        <Loading label="Loading your menu…" />
      ) : menu.isError ? (
        <>
          <ErrorMessage>Could not load your menu.</ErrorMessage>
          <Action
            title="Retry menu"
            variant="secondary"
            onPress={() => {
              void menu.refetch();
            }}
          />
        </>
      ) : !menu.data ? (
        <View style={styles.panel}>
          <Body>Generate a menu to see today’s suggestions for each meal.</Body>
          <Action
            title={write.pending ? "Preparing your menu…" : "Generate today’s menu"}
            disabled={write.locked}
            onPress={() => generate(false)}
          />
        </View>
      ) : null}
      <View>
        {mealTypes.map((type) => {
          const count = mealOptions(menu.data?.meals, type).length;
          return (
            <NavigationRow
              key={type}
              title={titleCase(type)}
              icon={Plus}
              description={count > 0 ? `${count} meal options` : "Meal details and history"}
              href={{ pathname: "/meal/[slot]", params: { slot: type.toLowerCase() } }}
            />
          );
        })}
      </View>
      <Action title="Log a meal" variant="secondary" onPress={() => setEntryDay(day)} />
      <View>
        <NavigationRow title="Meal history" icon={History} href="/nutrition-history" />
        <NavigationRow
          title="Insights & food preferences"
          icon={Salad}
          href="/nutrition-preferences"
        />
      </View>
      {menu.data ? (
        <>
          <Text accessibilityRole="header" style={styles.rowTitle}>
            Cook with what you have
          </Text>
          <Body>
            Separate ingredients with commas. Your coach will replace options for the chosen meal.
          </Body>
          <Field
            label="Available ingredients"
            value={ingredients}
            onChangeText={setIngredients}
            maxLength={1000}
            editable={!write.locked}
          />
          <Choices title="Meal to update">
            {mealTypes.map((item) => (
              <Choice
                key={item}
                role="radio"
                label={titleCase(item)}
                selected={slot === item}
                onPress={() => {
                  if (!write.locked) setSlot(item);
                }}
              />
            ))}
          </Choices>
          <Action
            title={write.pending ? "Updating menu…" : "Update from pantry"}
            disabled={write.locked || !ingredients.split(",").some((item) => item.trim())}
            onPress={() => generate(true)}
          />
        </>
      ) : null}
      {write.error ? <ErrorMessage>{write.error}</ErrorMessage> : null}
      {write.uncertain ? (
        <Action
          title="Reload current menu"
          onPress={() => {
            void menu.refetch();
            void summary.refetch();
          }}
        />
      ) : null}
    </Screen>
  );
}
