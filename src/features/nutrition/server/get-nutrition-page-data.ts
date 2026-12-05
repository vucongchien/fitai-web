import "server-only";
import { createClient } from "@connectrpc/connect";

import {
  adaptNutritionPageData,
  WEEK_DAYS,
} from "@/features/nutrition/model/nutrition-page.mapper";
import type { NutritionPageData } from "@/features/nutrition/model/nutrition-page.types";
import { todayMenuState } from "@/features/nutrition/model/today-menu-state";
import { deduplicateMealRows } from "@/shared/api/bff/aggregate/nutrition-daily";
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

const DEFAULT_SUMMARY = {
  consumedCalories: 0,
  targetCalories: 2000,
};

async function getRealNutritionPageData(
  accessToken: string,
  userId: string,
  locale: string,
): Promise<NutritionPageData> {
  const transport = createServerTransport(accessToken);
  const client = createClient(NutritionService, transport);
  const now = new Date();

  console.info(`[getRealNutritionPageData] Calling gRPC for userId=${userId}`);

  const [summaryRes, historyRes, menuRes, profileRes] = await Promise.allSettled([
    client.getNutritionSummary({}),
    client.getNutritionHistory(mealHistoryRequestRange(now, WEEK_DAYS)),
    client.getTodayMenu({}),
    createClient(ProfileService, transport).getProfile({ userId }),
  ]);

  console.info(
    "[getRealNutritionPageData] summaryRes status:",
    summaryRes.status,
    summaryRes.status === "rejected" ? summaryRes.reason : "",
  );
  console.info(
    "[getRealNutritionPageData] historyRes status:",
    historyRes.status,
    historyRes.status === "rejected" ? historyRes.reason : "",
  );
  console.info(
    "[getRealNutritionPageData] menuRes status:",
    menuRes.status,
    menuRes.status === "rejected" ? menuRes.reason : "",
  );
  const summary =
    summaryRes.status === "fulfilled" && summaryRes.value ? summaryRes.value : DEFAULT_SUMMARY;
  const historyRaw =
    historyRes.status === "fulfilled" && historyRes.value?.meals ? historyRes.value.meals : [];
  const timeZone = resolveTimeZone(
    profileRes.status === "fulfilled" ? profileRes.value.timezone : undefined,
  );
  const today = toZonedDayKey(now, timeZone) ?? now.toISOString().split("T")[0];
  const history = deduplicateMealRows(historyRaw, timeZone);

  const todayMenu =
    menuRes.status === "fulfilled" && menuRes.value
      ? (menuRes.value.meals as any) || menuRes.value
      : undefined;

  const missingFields =
    profileRes.status === "fulfilled" ? [...profileRes.value.missingFields] : [];
  return {
    ...adaptNutritionPageData(summary, history, today, timeZone, todayMenu, locale),
    menuState: todayMenuState({
      hasMenu: menuRes.status === "fulfilled",
      missingFields,
      profileUpdatedAt: profileRes.status === "fulfilled" ? profileRes.value.updatedAt : "",
      now: Date.now(),
    }),
    missingFields,
  };
}

export async function getNutritionPageData(locale = "en-GB"): Promise<NutritionPageData> {
  const { accessToken, userId } = await getAuthenticatedSession();
  console.info(
    "[getNutritionPageData] accessToken present:",
    Boolean(accessToken),
    "userId:",
    userId,
  );

  if (process.env.FITAI_RPC_URL && accessToken) {
    try {
      return await getRealNutritionPageData(accessToken, userId || "", locale);
    } catch (error) {
      console.warn("[getNutritionPageData] gRPC error:", error);
    }
  }

  const now = new Date();
  return adaptNutritionPageData(
    DEFAULT_SUMMARY,
    [],
    toZonedDayKey(now, DEFAULT_TIME_ZONE) ?? now.toISOString().split("T")[0],
    DEFAULT_TIME_ZONE,
    undefined,
    locale,
  );
}
