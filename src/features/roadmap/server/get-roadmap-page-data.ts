import "server-only";
import { Code, ConnectError, createClient } from "@connectrpc/connect";

import { toRoadmapGenerationView } from "@/features/roadmap/model/roadmap-generation";
import type { RoadmapPageData } from "@/features/roadmap/model/roadmap-page.types";
import { CoachingService } from "@/shared/api/gen/contracts/core/coaching/v1/service/coaching_service_pb";
import { ProfileService } from "@/shared/api/gen/contracts/supporting/profile/v1/service/profile_service_pb";
import { createServerTransport } from "@/shared/api/server/transport";
import { getAuthenticatedSession } from "@/shared/auth/session";
import { getRequestLocale, getTaxonomyTranslator } from "@/shared/i18n/server";

import { adaptRoadmapPageData } from "../model/roadmap-page.mapper";

const EMPTY_ROADMAP_DATA: RoadmapPageData = {
  activeWeek: 1,
  weeks: [],
  currentWeekSessions: [],
  currentWeekLabel: "No schedule available",
  currentWeekDateRange: "",
  contextItems: [],
};

/** No roadmap yet: what the coach card needs to say where the plan stands. */
async function noRoadmapData(accessToken: string, userId: string): Promise<RoadmapPageData> {
  const transport = createServerTransport(accessToken);
  const [generationRes, profileRes] = await Promise.allSettled([
    createClient(CoachingService, transport).getRoadmapGeneration({}),
    createClient(ProfileService, transport).getProfile({ userId }),
  ]);
  return {
    ...EMPTY_ROADMAP_DATA,
    error: { type: "NO_ROADMAP", message: "Active roadmap not found." },
    generation:
      generationRes.status === "fulfilled"
        ? toRoadmapGenerationView(generationRes.value.generation)
        : null,
    missingFields: profileRes.status === "fulfilled" ? [...profileRes.value.missingFields] : [],
  };
}

async function getRealRoadmapPageData(
  accessToken: string,
  userId: string,
): Promise<RoadmapPageData> {
  const client = createClient(CoachingService, createServerTransport(accessToken));
  try {
    const locale = await getRequestLocale();
    const [res, tTaxonomy] = await Promise.all([
      client.getActiveRoadmap({}),
      getTaxonomyTranslator(locale),
    ]);
    if (!res.roadmap) {
      return noRoadmapData(accessToken, userId);
    }
    return adaptRoadmapPageData(res.roadmap, locale, tTaxonomy);
  } catch (error) {
    if (error instanceof ConnectError && error.code === Code.NotFound) {
      return noRoadmapData(accessToken, userId);
    }
    throw error;
  }
}

export async function getRoadmapPageData(): Promise<RoadmapPageData> {
  const { accessToken, userId } = await getAuthenticatedSession();

  if (process.env.FITAI_RPC_URL && accessToken) {
    try {
      return await getRealRoadmapPageData(accessToken, userId || "");
    } catch (error) {
      console.warn("[getRoadmapPageData] gRPC error:", error);
      return {
        ...EMPTY_ROADMAP_DATA,
        error: {
          type: "CONNECTION_ERROR",
          message: error instanceof Error ? error.message : "Connection reset",
        },
      };
    }
  }

  return {
    ...EMPTY_ROADMAP_DATA,
    error: {
      type: "CONNECTION_ERROR",
      message: "gRPC backend address not configured.",
    },
  };
}
