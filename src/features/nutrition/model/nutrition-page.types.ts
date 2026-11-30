import type { TodayMenuState } from "@/features/nutrition/model/today-menu-state";
import type { DailyCalories, MealSlotGroup } from "@/shared/api/bff/aggregate/nutrition-daily";

/** A macro's mean daily intake; no target, as the proto gives no floor or ceiling. */
export interface MacroReading {
  gramsPerDay: number;
  label: string;
}

export interface TodayNutritionStats {
  calories: number;
  carbs: number;
  fat: number;
  protein: number;
  targetCalories: number;
  targetCarbs?: number;
  targetFat?: number;
  targetProtein?: number;
}

export interface NutritionPageData {
  /** Calories per day across the week, for the trend chart. */
  calorieSeries: DailyCalories[];
  /** Mean daily calories across days that have logs; null when nothing is logged. */
  caloriesAverage: number | null;
  caloriesTargetPerDay: number;
  /** Context line under the ring, e.g. "31 July – 6 August". */
  dateLabel: string;
  /** Days with at least one logged meal, out of seven. */
  daysLogged: number;
  macros: MacroReading[];
  mealsLogged: number;
  /** Today's meal slots for the timeline. */
  slots: MealSlotGroup[];
  /** Today's actual consumed nutrition summary. */
  todayStats: TodayNutritionStats;
  /** Whether today's menu exists, is being prepared, or what it still needs. */
  menuState?: TodayMenuState;
  missingForMenu?: string[];
}
