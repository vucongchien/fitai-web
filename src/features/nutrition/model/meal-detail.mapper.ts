import type {
  MealChoice,
  MealDetailPageData,
  PriceTier,
} from "@/features/nutrition/model/meal-detail.types";
import type {
  MealLogRow,
  MealSlot,
  MealOptionRow,
} from "@/shared/api/bff/aggregate/nutrition-daily";
import {
  groupMealsBySlot,
  MEAL_SLOT_LABELS,
  normalizeTodayMenu,
} from "@/shared/api/bff/aggregate/nutrition-daily";
import type { DayKey } from "@/shared/calendar/day-key";

export type { MealOptionRow };
export { normalizeTodayMenu };

/** Structural subset of `GetTodayMenuResponse.meals` (`DailyMeals`). */
export interface DailyMenuRows {
  breakfast?: MealOptionRow[];
  dinner?: MealOptionRow[];
  lunch?: MealOptionRow[];
  snack?: MealOptionRow[];
}

/** `MealOption.price_tier` is a bare string; normalize defensively. */
export function toPriceTier(raw: string): PriceTier | null {
  switch (raw.trim().toUpperCase()) {
    case "LOW": {
      return "low";
    }
    case "MEDIUM": {
      return "medium";
    }
    case "HIGH": {
      return "high";
    }
    default: {
      return null;
    }
  }
}

function optionsForSlot(menu: DailyMenuRows, slot: MealSlot): MealOptionRow[] {
  const normalized = normalizeTodayMenu(menu);
  return normalized[slot] ?? [];
}

export function cleanMealDisplayName(rawName: string): string {
  const match =
    /^([0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12})-(.+)$/.exec(
      rawName.trim(),
    );
  if (match && match[2]) {
    return match[2].trim();
  }
  return rawName.trim();
}

export function isRealMealOption(
  _rawOption: string | (MealOptionRow & { isNutiFoodProduct?: boolean }),
): boolean {
  return true;
}

function toChoice(option: MealOptionRow, index: number): MealChoice {
  const steps =
    option.cookingSteps && option.cookingSteps.length > 0
      ? option.cookingSteps
      : option.recipeSteps || [];
  return {
    calories: Math.round(option.calories),
    carbs: Math.round(option.carbs),
    cookingSteps: steps,
    description: option.description,
    fat: Math.round(option.fat),
    id: option.optionId || `${option.mealName}-${index}`,
    ingredients: option.ingredients || [],
    isLogged: option.isLogged,
    isNutiFoodProduct: option.isNutiFoodProduct,
    name: cleanMealDisplayName(option.mealName),
    optionId: option.optionId,
    priceTier: toPriceTier(option.priceTier),
    protein: Math.round(option.protein),
    rawName: option.mealName,
    recipeSteps: steps,
    scheduledTime: option.scheduledTime,
  };
}

/** Loose comparison so "Lean beef pho" and "lean beef pho " count as the same dish. */
function sameDish(left: string, right: string) {
  return cleanMealDisplayName(left).toLowerCase() === cleanMealDisplayName(right).toLowerCase();
}

// All meal history dates use the same calendar-day keys as the meal detail view.
export function adaptMealDetailPageData(
  menu: DailyMenuRows,
  mealRows: readonly MealLogRow[],
  slot: MealSlot,
  today: DayKey,
  timeZone: string,
): MealDetailPageData {
  const group = groupMealsBySlot(mealRows, today, timeZone).find((entry) => entry.slot === slot);
  const eaten = group?.meals ?? [];
  const rawOptions = optionsForSlot(menu, slot);

  const validChoices = rawOptions.map((option, index) => toChoice(option, index));

  const choices = validChoices.filter(
    (choice) => !eaten.some((meal) => sameDish(meal.name, choice.name)),
  );

  const loggedMeals = eaten.map((meal) => {
    const match = validChoices.find((choice) => sameDish(choice.name, meal.name));
    return {
      ...meal,
      cookingSteps: match?.cookingSteps ?? [],
      ingredients: match?.ingredients ?? [],
      recipeSteps: match?.recipeSteps ?? [],
    };
  });

  return {
    choices,
    loggedCalories: group?.calories ?? 0,
    loggedMeals,
    slot,
    slotLabel: MEAL_SLOT_LABELS[slot],
  };
}
