import "server-only";
import { Code, ConnectError, createClient } from "@connectrpc/connect";

import type { WorkoutStatsData } from "@/features/workout-stats/model/workout-stats.types";
import { flattenSessionPlans } from "@/shared/api/bff/aggregate/workout-adherence";
import { CoachingService } from "@/shared/api/gen/contracts/core/coaching/v1/service/coaching_service_pb";
import { ProfileService } from "@/shared/api/gen/contracts/supporting/profile/v1/service/profile_service_pb";
import { createServerTransport } from "@/shared/api/server/transport";
import { getAuthenticatedSession } from "@/shared/auth/session";
import { resolveTimeZone, toZonedDayKey } from "@/shared/calendar/day-key";
import { readTrainingInsights } from "@/shared/training/read-training-insights";
import type { TrainingInsights } from "@/shared/training/training-insights";

import { adaptWorkoutStatsData } from "../model/workout-stats.mapper";

// Only the current week is shown; a second week would be fetched and never read.
const TRAINING_WEEKS = 1;

function hasLoggedTraining(training: TrainingInsights): boolean {
  return (
    training.status === "ready" &&
    (training.lifetimeSessions > 0 ||
      training.weeks.some(
        (week) => week.sessions > 0 || week.sets > 0 || week.minutes > 0 || week.muscles.length > 0,
      ))
  );
}

export async function getWorkoutStatsData(): Promise<WorkoutStatsData> {
  const { accessToken, userId } = await getAuthenticatedSession();

  const emptyStats: WorkoutStatsData = {
    adherence: { scheduled: 0, completed: 0, percentage: 0 },
    dateLabel: "",
    training: { status: "unavailable" },
  };

  if (!process.env.FITAI_RPC_URL || !accessToken) {
    return {
      ...emptyStats,
      error: { type: "CONNECTION_ERROR", message: "gRPC backend address not configured." },
    };
  }

  try {
    const transport = createServerTransport(accessToken);
    const coachingClient = createClient(CoachingService, transport);
    const profileClient = createClient(ProfileService, transport);
    const profile = profileClient.getProfile({ userId: userId || "" }).catch(() => undefined);

    const [roadmapRes, training, profileValue] = await Promise.all([
      coachingClient.getActiveRoadmap({}).catch((error) => {
        if (ConnectError.from(error).code === Code.NotFound) {
          return { roadmap: undefined };
        }
        throw error;
      }),
      readTrainingInsights(
        transport,
        TRAINING_WEEKS,
        profile.then((value) => value?.experienceLevel),
      ),
      profile,
    ]);
    const now = new Date();
    const todayStr =
      toZonedDayKey(now, resolveTimeZone(profileValue?.timezone)) ?? now.toISOString().slice(0, 10);

    if (!roadmapRes.roadmap && !hasLoggedTraining(training)) {
      return {
        ...emptyStats,
        error: { type: "NO_ROADMAP", message: "Active roadmap not found." },
      };
    }

    const sessionPlans = roadmapRes.roadmap ? flattenSessionPlans(roadmapRes.roadmap) : [];
    return adaptWorkoutStatsData(sessionPlans, todayStr, training);
  } catch (error) {
    console.warn("[getWorkoutStatsData] gRPC call failed:", error);
    return {
      ...emptyStats,
      error: {
        type: "CONNECTION_ERROR",
        message: error instanceof Error ? error.message : "Connection reset",
      },
    };
  }
}
