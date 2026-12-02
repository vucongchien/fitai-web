import "server-only";
import { createClient } from "@connectrpc/connect";

import { adaptNutritionPageData } from "@/features/nutrition/model/nutrition-page.mapper";
import type { NutritionPageData } from "@/features/nutrition/model/nutrition-page.types";
import { todayMenuState } from "@/features/nutrition/model/today-menu-state";
import { dayKeyRange, toDayKey } from "@/shared/api/bff/aggregate/day-key";
import { deduplicateMealRows } from "@/shared/api/bff/aggregate/nutrition-daily";
import { NutritionService } from "@/shared/api/gen/contracts/core/nutrition/v1/service/nutrition_service_pb";
import { ProfileService } from "@/shared/api/gen/contracts/supporting/profile/v1/service/profile_service_pb";
import { createServerTransport } from "@/shared/api/server/transport";
import { getAuthenticatedSession } from "@/shared/auth/session";
import type { AppLocale } from "@/shared/i18n/config";
import { getRequestLocale } from "@/shared/i18n/server";

const DEFAULT_SUMMARY = {
  consumedCalories: 0,
  targetCalories: 2000,
};

async function getRealNutritionPageData(
  accessToken: string,
  userId: string,
  locale: AppLocale,
): Promise<NutritionPageData> {
  const transport = createServerTransport(accessToken);
  const client = createClient(NutritionService, transport);
  const today = toDayKey(new Date()) ?? new Date().toISOString().split("T")[0];

  console.info(`[getRealNutritionPageData] Calling gRPC for userId=${userId}, today=${today}`);

  const [summaryRes, historyRes, menuRes, profileRes] = await Promise.allSettled([
    client.getNutritionSummary({}),
    client.getNutritionHistory({
      endDate: today,
      startDate: dayKeyRange(today, 7)[0] ?? today,
    }),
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
  const history = deduplicateMealRows(historyRaw);

  const todayMenu =
    menuRes.status === "fulfilled" && menuRes.value
      ? (menuRes.value.meals as any) || menuRes.value
      : undefined;

  const missingFields =
    profileRes.status === "fulfilled" ? [...profileRes.value.missingFields] : [];
  return {
    ...adaptNutritionPageData(summary, history, today, todayMenu, locale),
    menuState: todayMenuState({
      hasMenu: menuRes.status === "fulfilled",
      missingFields,
      profileUpdatedAt: profileRes.status === "fulfilled" ? profileRes.value.updatedAt : "",
      now: Date.now(),
    }),
    missingFields,
  };
}

export async function getNutritionPageData(): Promise<NutritionPageData> {
  const [{ accessToken, userId }, locale] = await Promise.all([
    getAuthenticatedSession(),
    getRequestLocale(),
  ]);
  const today = toDayKey(new Date()) ?? new Date().toISOString().split("T")[0];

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

  return adaptNutritionPageData(DEFAULT_SUMMARY, [], today, undefined, locale);
}
