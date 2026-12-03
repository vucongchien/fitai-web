import { create } from "@bufbuild/protobuf";
import {
  LogMealRequestSchema,
  type DailyMeals,
  type MealLogItem,
} from "@fitai/contracts/contracts/core/nutrition/v1/message/nutrition_messages_pb";

export const mealTypes = ["BREAKFAST", "LUNCH", "DINNER", "SNACK"] as const;
export type MealType = (typeof mealTypes)[number];
export function mealType(value: unknown) {
  if (typeof value !== "string") return;
  return mealTypes.find((slot) => slot === value.trim().toUpperCase());
}

export function mealOptions(meals: DailyMeals | undefined, slot: MealType) {
  return meals?.[slot.toLowerCase() as Lowercase<MealType>] ?? [];
}

export function mealsForSlot(meals: MealLogItem[], slot: MealType) {
  const matching = meals.filter((meal) => meal.mealLogId && mealType(meal.mealType) === slot);
  return [...new Map(matching.map((meal) => [meal.mealLogId, meal])).values()].sort(
    (a, b) => (Date.parse(b.loggedAt) || 0) - (Date.parse(a.loggedAt) || 0),
  );
}
export const titleCase = (value: string) =>
  value.charAt(0).toUpperCase() + value.slice(1).toLowerCase();

export function numeric(value: string, label: string, min: number, max: number) {
  if (!value.trim()) throw new Error(`Enter ${label.toLowerCase()}.`);
  const number = Number(value);
  if (!Number.isFinite(number) || number < min || number > max)
    throw new Error(`${label} must be between ${min} and ${max}.`);
  return number;
}

export function mealRequest(
  name: string,
  type: MealType,
  numbers: { calories: string; protein: string; carbs: string; fat: string },
) {
  if (!name.trim() || name.trim().length > 200)
    throw new Error("Enter a meal name (1–200 characters).");
  const slot = mealType(type);
  if (!slot) throw new Error("Choose a valid meal.");
  return create(LogMealRequestSchema, {
    mealName: name.trim(),
    mealType: slot,
    calories: numeric(numbers.calories, "Calories", 1, 10_000),
    protein: numeric(numbers.protein, "Protein", 0, 1_000),
    carbs: numeric(numbers.carbs, "Carbs", 0, 1_000),
    fat: numeric(numbers.fat, "Fat", 0, 1_000),
  });
}

export function dateRange(start: string, end: string) {
  for (const day of [start, end]) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(day)) throw new Error("Use YYYY-MM-DD for both dates.");
    const date = new Date(`${day}T00:00:00Z`);
    if (!Number.isFinite(date.getTime()) || date.toISOString().slice(0, 10) !== day)
      throw new Error("Enter valid calendar dates.");
  }
  if (start > end) throw new Error("Start date must not follow end date.");
  return { startDate: start, endDate: end };
}

export function recentDays(days: number, now = new Date()) {
  const from = new Date(now);
  from.setUTCDate(from.getUTCDate() - days + 1);
  return { startDate: from.toISOString().slice(0, 10), endDate: now.toISOString().slice(0, 10) };
}
