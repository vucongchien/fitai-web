import type { NutritionPageData } from "@/features/nutrition/model/nutrition-page.types";
import type { MealLogRow } from "@/shared/api/bff/aggregate/nutrition-daily";
import {
  averageDailyCalories,
  countLoggedDays,
  countMealsInWindow,
  dailyCalorieSeries,
  groupMealsBySlot,
  mealsInWindow,
  totalMacros,
} from "@/shared/api/bff/aggregate/nutrition-daily";
import type { DayKey } from "@/shared/calendar/day-key";
import { dayKeyRange } from "@/shared/calendar/day-key";

/** Structural subset of `GetNutritionSummaryResponse`. */
interface NutritionSummaryLike {
  consumedCalories: number;
  consumedMacros?: { carbGrams: number; fatGrams: number; proteinGrams: number };
  targetCalories: number;
  targetMacros?: { carbGrams: number; fatGrams: number; proteinGrams: number };
}

/** Mean per logged day, so a partly logged week is not read as a shortfall. */
function perDay(total: number, loggedDays: number): number {
  if (loggedDays <= 0) {
    return 0;
  }
  return Math.round(total / loggedDays);
}

export const WEEK_DAYS = 7;

const formatRangeDay = (date: Date, withMonth: boolean, locale: string) =>
  date.toLocaleDateString(locale, {
    day: "numeric",
    month: withMonth ? "long" : undefined,
    timeZone: "UTC",
  });

/** Formats a range as "31 July – 6 August". */
export function formatRangeLabel(startKey: DayKey, endKey: DayKey, locale = "en-GB"): string {
  const start = new Date(`${startKey}T00:00:00Z`);
  const end = new Date(`${endKey}T00:00:00Z`);
  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) {
    return endKey;
  }

  const sameMonth = start.getUTCMonth() === end.getUTCMonth();
  return `${formatRangeDay(start, !sameMonth, locale)} – ${formatRangeDay(end, true, locale)}`;
}

// Group meal logs with the shared calendar-day keys used by the BFF.
export function adaptNutritionPageData(
  summary: NutritionSummaryLike,
  mealRows: readonly MealLogRow[],
  today: DayKey,
  timeZone: string,
  todayMenu?: Record<string, Array<{ calories: number; mealName: string }>>,
  locale = "en-GB",
): NutritionPageData {
  const window = dayKeyRange(today, WEEK_DAYS);
  const weekRows = mealsInWindow(mealRows, today, WEEK_DAYS, timeZone);
  const totals = totalMacros(weekRows);
  const loggedDays = countLoggedDays(mealRows, today, WEEK_DAYS, timeZone);

  const todayMeals = mealsInWindow(mealRows, today, 1, timeZone);
  const todayTotals = totalMacros(todayMeals);

  const todayCalories =
    summary.consumedCalories > 0 ? Math.round(summary.consumedCalories) : todayTotals.calories;
  const todayProtein = summary.consumedMacros?.proteinGrams
    ? Math.round(summary.consumedMacros.proteinGrams)
    : todayTotals.protein;
  const todayCarbs = summary.consumedMacros?.carbGrams
    ? Math.round(summary.consumedMacros.carbGrams)
    : todayTotals.carbs;
  const todayFat = summary.consumedMacros?.fatGrams
    ? Math.round(summary.consumedMacros.fatGrams)
    : todayTotals.fat;

  return {
    calorieSeries: dailyCalorieSeries(mealRows, today, WEEK_DAYS, timeZone),
    caloriesAverage: averageDailyCalories(mealRows, today, WEEK_DAYS, timeZone),
    caloriesTargetPerDay: Math.round(summary.targetCalories),
    dateLabel: formatRangeLabel(window[0] ?? today, today, locale),
    daysLogged: loggedDays,
    macros: [
      { gramsPerDay: perDay(totals.protein, loggedDays), label: "Protein" },
      { gramsPerDay: perDay(totals.carbs, loggedDays), label: "Carbs" },
      { gramsPerDay: perDay(totals.fat, loggedDays), label: "Fat" },
    ],
    mealsLogged: countMealsInWindow(mealRows, today, WEEK_DAYS, timeZone),
    slots: groupMealsBySlot(mealRows, today, timeZone, todayMenu),
    todayStats: {
      calories: todayCalories,
      carbs: todayCarbs,
      fat: todayFat,
      protein: todayProtein,
      targetCalories: Math.round(summary.targetCalories || 2000),
      targetCarbs: summary.targetMacros?.carbGrams
        ? Math.round(summary.targetMacros.carbGrams)
        : undefined,
      targetFat: summary.targetMacros?.fatGrams
        ? Math.round(summary.targetMacros.fatGrams)
        : undefined,
      targetProtein: summary.targetMacros?.proteinGrams
        ? Math.round(summary.targetMacros.proteinGrams)
        : undefined,
    },
  };
}
