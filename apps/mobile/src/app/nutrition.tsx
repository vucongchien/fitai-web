import type { MealOption } from "@fitai/contracts/contracts/core/nutrition/v1/message/nutrition_messages_pb";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { router } from "expo-router";
import { useState } from "react";
import { Text, View } from "react-native";

import { useAccountWrite } from "../api/use-account-write";
import { useAuth, useClients } from "../auth/provider";
import { LogMeal } from "../nutrition/log-meal";
import { mealTypes, titleCase, type MealType } from "../nutrition/model";
import { menuQuery, summaryQuery } from "../nutrition/queries";
import { useToday } from "../nutrition/today";
import { Choice, Choices } from "../ui/choice";
import { Action, Body, ErrorMessage, Field, Loading, Screen, styles } from "../ui/primitives";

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
  const [selected, setSelected] = useState<{ option?: MealOption; type: MealType; day: string }>();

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

  if (selected?.day === day)
    return (
      <Screen key="log" title="Log a meal">
        <LogMeal
          key={`${day}:${selected.type}:${selected.option?.mealName ?? "custom"}`}
          option={selected.option}
          type={selected.type}
        />
        <Action
          title="Back to nutrition"
          variant="secondary"
          onPress={() => setSelected(undefined)}
        />
      </Screen>
    );

  return (
    <Screen key="nutrition" title="Fuel your progress.">
      <Body>Your menu, meal log and daily targets. Dates follow UTC, like the web dashboard.</Body>
      {summary.isPending ? (
        <Loading label="Loading today’s totals…" />
      ) : summary.isError ? (
        <>
          <ErrorMessage>Could not load nutrition totals.</ErrorMessage>
          <Action
            title="Retry totals"
            onPress={() => {
              void summary.refetch();
            }}
          />
        </>
      ) : summary.data ? (
        <View style={styles.row}>
          <Text style={styles.rowTitle}>
            {Math.round(summary.data.consumedCalories)} / {Math.round(summary.data.targetCalories)}{" "}
            kcal
          </Text>
          {summary.data.consumedMacros && summary.data.targetMacros ? (
            <>
              <Body>
                Protein {Math.round(summary.data.consumedMacros.proteinGrams)} /{" "}
                {Math.round(summary.data.targetMacros.proteinGrams)} g
              </Body>
              <Body>
                Carbs {Math.round(summary.data.consumedMacros.carbGrams)} /{" "}
                {Math.round(summary.data.targetMacros.carbGrams)} g · Fat{" "}
                {Math.round(summary.data.consumedMacros.fatGrams)} /{" "}
                {Math.round(summary.data.targetMacros.fatGrams)} g
              </Body>
            </>
          ) : (
            <Body>Macro totals are unavailable.</Body>
          )}
        </View>
      ) : (
        <Body>No daily plan yet. Generate your menu after completing your health profile.</Body>
      )}
      <Action title="Log a meal" onPress={() => setSelected({ type: "LUNCH", day })} />
      <Action
        title="Meal history"
        variant="secondary"
        onPress={() => router.push("/nutrition-history")}
      />
      <Action
        title="Insights & food preferences"
        variant="secondary"
        onPress={() => router.push("/nutrition-preferences")}
      />
      {menu.isPending ? (
        <Loading label="Loading your menu…" />
      ) : menu.isError ? (
        <>
          <ErrorMessage>Could not load your menu.</ErrorMessage>
          <Action
            title="Retry menu"
            onPress={() => {
              void menu.refetch();
            }}
          />
        </>
      ) : !menu.data ? (
        <Action
          title={write.pending ? "Preparing your menu…" : "Generate today’s menu"}
          disabled={write.locked}
          onPress={() => generate(false)}
        />
      ) : (
        mealTypes.map((type) => {
          const options =
            menu.data?.meals?.[type.toLowerCase() as "breakfast" | "lunch" | "dinner" | "snack"] ??
            [];
          return (
            <View key={type} style={styles.row}>
              <Text accessibilityRole="header" style={styles.rowTitle}>
                {titleCase(type)}
              </Text>
              {!options.length ? (
                <Body>No options provided for this meal.</Body>
              ) : (
                options.map((option, index) => (
                  <View key={`${index}:${option.mealName}`} style={styles.row}>
                    <Text style={styles.rowTitle}>{option.mealName}</Text>
                    <Body>
                      {Math.round(option.calories)} kcal · P {Math.round(option.protein)} · C{" "}
                      {Math.round(option.carbs)} · F {Math.round(option.fat)} g
                    </Body>
                    {option.description ? <Body>{option.description}</Body> : null}
                    {option.recipeSteps.map((step, stepIndex) => (
                      <Body key={stepIndex}>
                        {stepIndex + 1}. {step}
                      </Body>
                    ))}
                    <Action
                      title={`Log ${option.mealName}`}
                      variant="secondary"
                      onPress={() => setSelected({ option, type, day })}
                    />
                  </View>
                ))
              )}
            </View>
          );
        })
      )}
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
