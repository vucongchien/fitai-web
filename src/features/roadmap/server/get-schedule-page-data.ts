import "server-only";
import { createClient } from "@connectrpc/connect";

import { CoachingService } from "@/shared/api/gen/contracts/core/coaching/v1/service/coaching_service_pb";
import { createServerTransport } from "@/shared/api/server/transport";
import { getAuthenticatedSession } from "@/shared/auth/session";
import { profileTodayKey } from "@/shared/roadmap/profile-today";
import { adaptSchedulePageData } from "@/shared/roadmap/roadmap-page.mapper";
import type { SchedulePageData } from "@/shared/roadmap/roadmap-page.types";

const EMPTY_SCHEDULE_DATA: SchedulePageData = {
  activeWeek: 1,
  weeks: [],
};

async function getRealSchedulePageData(
  accessToken: string,
  userId: string,
  locale: string,
): Promise<SchedulePageData> {
  const transport = createServerTransport(accessToken);
  const [res, todayKey] = await Promise.all([
    createClient(CoachingService, transport).getActiveRoadmap({}),
    profileTodayKey(transport, userId),
  ]);
  if (!res.roadmap) {
    throw new Error("Active roadmap not found.");
  }
  return adaptSchedulePageData(res.roadmap, locale, todayKey);
}

export async function getSchedulePageData(locale = "en-US"): Promise<SchedulePageData> {
  const { accessToken, userId } = await getAuthenticatedSession();

  if (process.env.FITAI_RPC_URL && accessToken) {
    try {
      return await getRealSchedulePageData(accessToken, userId || "", locale);
    } catch (error) {
      console.warn("[getSchedulePageData] gRPC error:", error);
    }
  }

  return EMPTY_SCHEDULE_DATA;
}
