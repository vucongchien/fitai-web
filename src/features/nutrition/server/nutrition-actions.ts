"use server";

import { Code, ConnectError, createClient } from "@connectrpc/connect";
import { revalidatePath } from "next/cache";

import type { MealSlot } from "@/shared/api/bff/aggregate/nutrition-daily";
import { NutritionService } from "@/shared/api/gen/contracts/core/nutrition/v1/service/nutrition_service_pb";
import { createServerTransport } from "@/shared/api/server/transport";
import { getAccessToken } from "@/shared/auth/session";

export interface LogMealInput {
  calories: number;
  carbs: number;
  fat: number;
  mealName: string;
  protein: number;
  slot: MealSlot;
}

export type LogMealResult = { mealLogId: string; ok: true } | { message: string; ok: false };

/** `useActionState` shape, so a failure can render next to the control that caused it. */
export type LogMealState =
  | { status: "error"; message: string }
  | { status: "idle" }
  | { status: "saved" };

const SLOTS: readonly MealSlot[] = ["breakfast", "lunch", "dinner", "snack"];

function readNumber(form: FormData, key: string) {
  const raw = form.get(key);
  if (typeof raw !== "string" || raw.trim() === "") {
    return 0;
  }
  return Number(raw);
}

export async function logMealAction(
  _previous: LogMealState,
  form: FormData,
): Promise<LogMealState> {
  const rawSlot = form.get("slot");
  const slot = SLOTS.find((candidate) => candidate === rawSlot);
  if (!slot) {
    return { message: "That meal slot is not recognized.", status: "error" };
  }

  const result = await logMeal({
    calories: readNumber(form, "calories"),
    carbs: readNumber(form, "carbs"),
    fat: readNumber(form, "fat"),
    mealName: typeof form.get("mealName") === "string" ? String(form.get("mealName")) : "",
    protein: readNumber(form, "protein"),
    slot,
  });

  return result.ok ? { status: "saved" } : { message: result.message, status: "error" };
}

/** `LogMealRequest.meal_type` expects the upper-case wire spelling. */
const WIRE_MEAL_TYPE: Record<MealSlot, string> = {
  breakfast: "BREAKFAST",
  dinner: "DINNER",
  lunch: "LUNCH",
  snack: "SNACK",
};

/** Transport-level failure: the backend is not answering at all. */
function isUnreachable(error: unknown): boolean {
  const message = error instanceof Error ? error.message : String(error);
  return /fetch failed|ECONNREFUSED|ENOTFOUND|EAI_AGAIN|socket hang up|network/i.test(message);
}

/** Every screen that reads today's log. */
function revalidateReaders(slot: MealSlot) {
  revalidatePath("/nutrition");
  revalidatePath(`/nutrition/${slot}`);
  revalidatePath("/nutrition/breakfast");
  revalidatePath("/nutrition/lunch");
  revalidatePath("/nutrition/dinner");
  revalidatePath("/nutrition/snack");
  revalidatePath("/home");
}

function validate(input: LogMealInput): string | null {
  if (!input.mealName.trim()) {
    return "Give the meal a name before saving it.";
  }
  if (!WIRE_MEAL_TYPE[input.slot]) {
    return "That meal slot is not recognized.";
  }

  const numbers = [input.calories, input.protein, input.carbs, input.fat];
  if (numbers.some((value) => !Number.isFinite(value) || value < 0)) {
    return "Calories and macros must be zero or more.";
  }
  if (input.calories > 10_000) {
    return "That calorie figure looks too high to be a single meal.";
  }

  return null;
}

import { cleanMealDisplayName } from "@/features/nutrition/model/meal-detail.mapper";

export async function logMeal(input: LogMealInput): Promise<LogMealResult> {
  const invalid = validate(input);
  if (invalid) {
    return { message: invalid, ok: false };
  }

  const loggedAt = new Date().toISOString();
  const accessToken = await getAccessToken();
  const cleanName = cleanMealDisplayName(input.mealName);

  if (process.env.FITAI_RPC_URL && accessToken) {
    try {
      const client = createClient(NutritionService, createServerTransport(accessToken));

      let response = await client.logMeal({
        calories: input.calories,
        carbs: input.carbs,
        fat: input.fat,
        loggedAt,
        mealName: cleanName,
        mealType: WIRE_MEAL_TYPE[input.slot],
        protein: input.protein,
      });

      if (!response.success && cleanName !== input.mealName.trim()) {
        response = await client.logMeal({
          calories: input.calories,
          carbs: input.carbs,
          fat: input.fat,
          loggedAt,
          mealName: input.mealName.trim(),
          mealType: WIRE_MEAL_TYPE[input.slot],
          protein: input.protein,
        });
      }

      if (!response.success) {
        return { message: response.message || "The meal could not be saved.", ok: false };
      }

      revalidateReaders(input.slot);
      return { mealLogId: response.mealLogId || `meal-${Date.now()}`, ok: true };
    } catch (error) {
      if (isUnreachable(error)) {
        console.warn("[logMeal] Backend unreachable:", error);
        return { message: "Backend service is currently unreachable.", ok: false };
      }

      const detail = error instanceof Error ? error.message : "Unknown transport error";
      console.error("[logMeal] ConnectRPC error:", error);
      return { message: `Could not save the meal: ${detail}`, ok: false };
    }
  }

  revalidateReaders(input.slot);
  return { mealLogId: `dev-meal-${Date.now()}`, ok: true };
}

export interface PantryMealOption {
  calories: number;
  carbs: number;
  description?: string;
  fat: number;
  mealName: string;
  priceTier?: string;
  protein: number;
  recipeSteps?: string[];
}

export interface PantryRecalibrateResult {
  meals?: {
    breakfast: PantryMealOption[];
    dinner: PantryMealOption[];
    lunch: PantryMealOption[];
    snack: PantryMealOption[];
  };
  message?: string;
  success: boolean;
}

export async function recalibratePantryAction(
  availableIngredients: string[],
  slot?: MealSlot,
): Promise<PantryRecalibrateResult> {
  try {
    const accessToken = await getAccessToken();
    const client = createClient(NutritionService, createServerTransport(accessToken));

    const payload: { availableIngredients: string[]; mealType?: string } = {
      availableIngredients,
    };
    if (slot && WIRE_MEAL_TYPE[slot]) {
      payload.mealType = WIRE_MEAL_TYPE[slot];
    }

    const res = await client.recalibratePlanWithPantry(payload);

    revalidatePath("/nutrition");
    if (slot) {
      revalidatePath(`/nutrition/${slot}`);
    }

    const mapOptions = (opts?: any[]): PantryMealOption[] =>
      (opts || []).map((o) => ({
        calories: Math.round(o.calories || 0),
        carbs: Math.round(o.carbs || 0),
        description: o.description || "",
        fat: Math.round(o.fat || 0),
        mealName: o.mealName || "",
        priceTier: o.priceTier || "",
        protein: Math.round(o.protein || 0),
        recipeSteps: Array.isArray(o.recipeSteps)
          ? o.recipeSteps
          : Array.isArray(o.recipe_steps)
            ? o.recipe_steps
            : [],
      }));

    return {
      meals: {
        breakfast: mapOptions(res.meals?.breakfast),
        dinner: mapOptions(res.meals?.dinner),
        lunch: mapOptions(res.meals?.lunch),
        snack: mapOptions(res.meals?.snack),
      },
      message: res.message || "Menu recalibrated with pantry ingredients",
      success: true,
    };
  } catch (error: any) {
    console.error("[recalibratePantryAction] Error:", error);
    const raw = typeof error?.message === "string" ? error.message : "";
    if (/plan not found/i.test(raw)) {
      return {
        message: "No menu for today yet. Create today's menu first before recalibrating.",
        success: false,
      };
    }
    return { message: raw || "Failed to recalibrate menu", success: false };
  }
}

export type GenerateTodayMenuResult = { ok: true } | { ok: false; message: string };

/** Builds today's menu from the profile; refused while the profile lacks what calories need. */
export async function generateTodayMenuAction(): Promise<GenerateTodayMenuResult> {
  try {
    const client = createClient(NutritionService, createServerTransport(await getAccessToken()));
    await client.generateTodayMenu({});
    revalidatePath("/nutrition");
    return { ok: true };
  } catch (error) {
    if (ConnectError.from(error).code === Code.FailedPrecondition) {
      return { ok: false, message: "Add your height, weight, birth date and gender first." };
    }
    console.error(
      "[gRPC NutritionService.GenerateTodayMenu] Error:",
      ConnectError.from(error).message,
    );
    return { ok: false, message: "We couldn't build today's menu. Please try again." };
  }
}
