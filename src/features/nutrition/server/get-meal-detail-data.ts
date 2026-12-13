import "server-only";
import { createClient } from "@connectrpc/connect";

import { adaptMealDetailPageData } from "@/features/nutrition/model/meal-detail.mapper";
import type { DailyMenuRows } from "@/features/nutrition/model/meal-detail.mapper";
import type { MealDetailPageData } from "@/features/nutrition/model/meal-detail.types";
import { todayMenuState } from "@/features/nutrition/model/today-menu-state";
import { deduplicateMealRows } from "@/shared/api/bff/aggregate/nutrition-daily";
import type { MealSlot } from "@/shared/api/bff/aggregate/nutrition-daily";
import { NutritionService } from "@/shared/api/gen/contracts/core/nutrition/v1/service/nutrition_service_pb";
import { ProfileService } from "@/shared/api/gen/contracts/supporting/profile/v1/service/profile_service_pb";
import { createServerTransport } from "@/shared/api/server/transport";
import { getAuthenticatedSession } from "@/shared/auth/session";
import {
  DEFAULT_TIME_ZONE,
  mealHistoryRequestRange,
  resolveTimeZone,
  toZonedDayKey,
} from "@/shared/calendar/day-key";

const EMPTY_DAILY_MENU: DailyMenuRows = {
  breakfast: [],
  lunch: [],
  dinner: [],
  snack: [],
};

export async function getMealDetailData(slot: MealSlot): Promise<MealDetailPageData> {
  const { accessToken, userId } = await getAuthenticatedSession();
  const now = new Date();

  if (process.env.FITAI_RPC_URL && accessToken) {
    try {
      const transport = createServerTransport(accessToken);
      const client = createClient(NutritionService, transport);

      const [menuRes, historyRes, profileRes] = await Promise.allSettled([
        client.getTodayMenu({}),
        // Only today is shown; the range is widened so UTC day bounds cover it in any zone.
        client.getNutritionHistory(mealHistoryRequestRange(now, 1)),
        createClient(ProfileService, transport).getProfile({ userId: userId || "" }),
      ]);

      const timeZone = resolveTimeZone(
        profileRes.status === "fulfilled" ? profileRes.value.timezone : undefined,
      );
      const today = toZonedDayKey(now, timeZone) ?? now.toISOString().split("T")[0];
      const history =
        historyRes.status === "fulfilled" && historyRes.value?.meals ? historyRes.value.meals : [];
      const rows = deduplicateMealRows(history, timeZone);

      const missingFields =
        profileRes.status === "fulfilled" ? [...profileRes.value.missingFields] : [];
      const menuState = todayMenuState({
        hasMenu: menuRes.status === "fulfilled" && Boolean(menuRes.value),
        missingFields,
        profileUpdatedAt: profileRes.status === "fulfilled" ? profileRes.value.updatedAt : "",
        now: Date.now(),
      });

      if (menuRes.status === "fulfilled" && menuRes.value) {
        const menu = (menuRes.value.meals as any) || menuRes.value;
        return {
          ...adaptMealDetailPageData(menu, rows, slot, today, timeZone),
          menuState,
          missingFields,
        };
      }

      return {
        ...adaptMealDetailPageData(EMPTY_DAILY_MENU, rows, slot, today, timeZone),
        menuState,
        missingFields,
      };
    } catch (error) {
      console.warn("[getMealDetailData] gRPC error:", error);
    }
  }

  return adaptMealDetailPageData(
    EMPTY_DAILY_MENU,
    [],
    slot,
    toZonedDayKey(now, DEFAULT_TIME_ZONE) ?? now.toISOString().split("T")[0],
    DEFAULT_TIME_ZONE,
  );
}
