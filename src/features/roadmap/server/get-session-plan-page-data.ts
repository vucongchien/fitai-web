import "server-only";
import { createClient } from "@connectrpc/connect";
import { cacheLife } from "next/cache";

import { CoachingService } from "@/shared/api/gen/contracts/core/coaching/v1/service/coaching_service_pb";
import { ProfileService } from "@/shared/api/gen/contracts/supporting/profile/v1/service/profile_service_pb";
import { createServerTransport } from "@/shared/api/server/transport";
import { getAuthenticatedSession } from "@/shared/auth/session";
import { adaptSessionPlanPageData } from "@/shared/roadmap/roadmap-page.mapper";
import type { SessionPlanPageData } from "@/shared/roadmap/roadmap-page.types";

const getEmptySessionPlanData = (sessionPlanId: string): SessionPlanPageData => ({
  sessionPlanId,
  title: "Workout Session",
  day: "",
  date: "",
  duration: null,
  targetRpe: null,
  sessionDescription: "No details available.",
  exercises: [],
  readinessNote: {
    variant: "safe",
    title: "Ready to train",
    description: "No active injury constraints recorded.",
  },
  featureNotes: [],
  preSessionChecks: [],
  startWorkoutHref: `/workouts/live/${sessionPlanId}`,
});

async function getRealSessionPlanData(
  sessionPlanId: string,
  accessToken: string,
  userId: string,
  locale: string,
): Promise<SessionPlanPageData> {
  const transport = createServerTransport(accessToken);
  const coachingClient = createClient(CoachingService, transport);
  const profileClient = createClient(ProfileService, transport);

  const [sessionRes, injuryRes] = await Promise.all([
    coachingClient.getSessionPlan({ sessionPlanId }),
    profileClient.getInjuryHistory({ userId }),
  ]);

  if (!sessionRes.sessionPlan) {
    throw new Error("Session plan not found.");
  }

  return adaptSessionPlanPageData(sessionRes.sessionPlan, injuryRes, locale);
}

// Private per-session cache with a 5-minute stale; a failed load expires at once so the next visit
// retries. revalidatePath / router.refresh() still render it fresh on the server.
export async function getSessionPlanPageData(
  sessionPlanId: string,
  locale = "en-US",
): Promise<SessionPlanPageData> {
  "use cache: private";
  const { accessToken, userId } = await getAuthenticatedSession();

  if (process.env.FITAI_RPC_URL && accessToken) {
    try {
      const data = await getRealSessionPlanData(sessionPlanId, accessToken, userId || "", locale);
      cacheLife("minutes");
      return data;
    } catch (error) {
      console.warn("[getSessionPlanPageData] gRPC error:", error);
    }
  }

  cacheLife({ stale: 0, revalidate: 1, expire: 60 });
  return getEmptySessionPlanData(sessionPlanId);
}
