import { createClient } from "@connectrpc/connect";
import { redirect } from "next/navigation";
import "server-only";

import { weeklyPlanAdherence } from "@/features/workout-stats/model/workout-stats.mapper";
import { deduplicateMealRows } from "@/shared/api/bff/aggregate/nutrition-daily";
import { flattenSessionPlans } from "@/shared/api/bff/aggregate/workout-adherence";
import { CoachingService } from "@/shared/api/gen/contracts/core/coaching/v1/service/coaching_service_pb";
import { NutritionService } from "@/shared/api/gen/contracts/core/nutrition/v1/service/nutrition_service_pb";
import { WorkoutExecutionService } from "@/shared/api/gen/contracts/core/workout_execution/v1/service/workout_execution_service_pb";
import { ProfileService } from "@/shared/api/gen/contracts/supporting/profile/v1/service/profile_service_pb";
import { createServerTransport } from "@/shared/api/server/transport";
import { getAuthenticatedSession } from "@/shared/auth/session";
import {
  DEFAULT_TIME_ZONE,
  mealHistoryRequestRange,
  resolveTimeZone,
  toZonedDayKey,
} from "@/shared/calendar/day-key";
import {
  injurySeverityLabel,
  jointRegionLabel,
  MUSCLE_GROUP_OPTIONS,
  muscleGroupLabel,
} from "@/shared/exercise/taxonomy";
import { readTrainingInsights } from "@/shared/training/read-training-insights";
import { calculateConsecutiveStreakDays } from "@/shared/utils/streak";

const TRAINING_PROGRESS_WEEKS = 12;
// The Calories tab of Metric Trend covers the last two weeks of meals.
const NUTRITION_TREND_DAYS = 14;

import {
  aggregateNutritionProgress,
  buildConsistencyHeatmap,
  calculateAdherencePercentage,
  mapPeriodicMetricsToEntries,
} from "../model/progress-aggregator";
import type { ProgressDashboardData } from "../model/types";

export async function getProgressDashboardData(locale = "en-US"): Promise<ProgressDashboardData> {
  const { accessToken, userId, userName } = await getAuthenticatedSession();
  if (!accessToken) {
    redirect("/login");
  }

  const athleteName = userName || (userId ? `Athlete ${userId.slice(-4)}` : "Athlete");
  const now = new Date();

  const fallbackData: ProgressDashboardData = {
    athleteName,
    currentWeightKg: 0,
    targetWeightKg: 0,
    currentBodyFatPercent: 0,
    targetBodyFatPercent: 0,
    heightCm: 0,
    entries: [],
    photos: [],
    weeklyGoal: null,
    streakDays: 0,
    training: { status: "unavailable" },
    heatmapWeeks: buildConsistencyHeatmap([], DEFAULT_TIME_ZONE, now, 12, locale),
    preferredMuscleGroups: [],
    activeInjuries: [],
  };

  if (!process.env.FITAI_RPC_URL) {
    return fallbackData;
  }

  try {
    const transport = createServerTransport(accessToken);
    const profileClient = createClient(ProfileService, transport);
    const workoutClient = createClient(WorkoutExecutionService, transport);
    const coachingClient = createClient(CoachingService, transport);
    const nutritionClient = createClient(NutritionService, transport);
    const profileRequest = profileClient.getProfile({ userId: userId || "" });
    const trainingRequest = readTrainingInsights(
      transport,
      TRAINING_PROGRESS_WEEKS,
      profileRequest.then(
        (profile) => profile.experienceLevel,
        () => undefined,
      ),
    );

    const [
      profileRes,
      metricsHistoryRes,
      injuryHistoryRes,
      workoutHistoryRes,
      roadmapRes,
      nutritionSummaryRes,
      nutritionHistoryRes,
    ] = await Promise.allSettled([
      profileRequest,
      profileClient.getBodyMetricsHistory({ userId: userId || "" }),
      profileClient.getInjuryHistory({ userId: userId || "" }),
      workoutClient.getWorkoutHistory({ limit: 120, offset: 0 }),
      coachingClient.getActiveRoadmap({}),
      typeof nutritionClient.getNutritionSummary === "function"
        ? nutritionClient.getNutritionSummary({})
        : Promise.resolve({ targetCalories: 0 }),
      typeof nutritionClient.getNutritionHistory === "function"
        ? nutritionClient.getNutritionHistory(mealHistoryRequestRange(now, NUTRITION_TREND_DAYS))
        : Promise.resolve({ meals: [] }),
    ]);

    const profileProto = profileRes.status === "fulfilled" ? profileRes.value : undefined;
    const timeZone = resolveTimeZone(profileProto?.timezone);
    const todayStr = toZonedDayKey(now, timeZone) ?? now.toISOString().slice(0, 10);
    const rawMetrics =
      metricsHistoryRes.status === "fulfilled" ? metricsHistoryRes.value.metrics : [];
    const rawInjuries =
      injuryHistoryRes.status === "fulfilled" ? injuryHistoryRes.value.injuries : [];
    const historySessions =
      workoutHistoryRes.status === "fulfilled" ? workoutHistoryRes.value.sessions : [];
    const roadmap = roadmapRes.status === "fulfilled" ? roadmapRes.value.roadmap : undefined;

    const profileHeightCm = profileProto?.heightCm ?? 0;
    const entries = mapPeriodicMetricsToEntries(rawMetrics, profileHeightCm, locale);
    const latestEntry = entries.at(-1);

    const currentWeightKg =
      latestEntry && latestEntry.weightKg > 0
        ? latestEntry.weightKg
        : Math.round((profileProto?.weightKg ?? 0) * 10) / 10;

    const currentBodyFatPercent =
      latestEntry && latestEntry.bodyFatPercent > 0
        ? latestEntry.bodyFatPercent
        : Math.round((profileProto?.bodyFatPercent ?? 0) * 10) / 10;

    const heightCm =
      latestEntry && latestEntry.heightCm > 0 ? latestEntry.heightCm : Math.round(profileHeightCm);

    const targetWeightKg = Math.round((profileProto?.targetWeightKg ?? 0) * 10) / 10;
    const targetBodyFatPercent = Math.round((profileProto?.targetBodyFatPercent ?? 0) * 10) / 10;

    const photos = entries.filter((e) => Boolean(e.progressPhotoUrl));

    const streakDays = calculateConsecutiveStreakDays(historySessions, timeZone, now);

    const sessionPlans = roadmap ? flattenSessionPlans(roadmap as any) : [];
    const { adherence } = weeklyPlanAdherence(sessionPlans, todayStr);

    const { scheduled, completed } = adherence;
    const weeklyGoal =
      scheduled > 0
        ? {
            completed,
            target: scheduled,
            percentage: calculateAdherencePercentage(completed, scheduled),
          }
        : null;

    const activeInjuries = rawInjuries
      .filter((inj) => !inj.isRecovered)
      .map((inj) => ({
        // The silhouette resolves by name: prefer the muscle, else the joint region.
        area: muscleGroupLabel(inj.muscle) || jointRegionLabel(inj.region),
        severity: injurySeverityLabel(inj.severity),
      }));

    const targetDailyCalories =
      nutritionSummaryRes.status === "fulfilled" && nutritionSummaryRes.value?.targetCalories
        ? nutritionSummaryRes.value.targetCalories
        : 0;
    const rawMeals =
      nutritionHistoryRes.status === "fulfilled" && nutritionHistoryRes.value?.meals
        ? nutritionHistoryRes.value.meals
        : [];
    const nutrition = aggregateNutritionProgress(
      deduplicateMealRows(rawMeals, timeZone),
      targetDailyCalories,
      todayStr,
      timeZone,
      NUTRITION_TREND_DAYS,
      locale,
    );

    return {
      athleteName: profileProto?.fullName || athleteName,
      currentWeightKg,
      targetWeightKg,
      currentBodyFatPercent,
      targetBodyFatPercent,
      heightCm,
      entries,
      photos,
      weeklyGoal,
      streakDays,
      training: await trainingRequest,
      heatmapWeeks: buildConsistencyHeatmap(historySessions as any, timeZone, now, 12, locale),
      preferredMuscleGroups: (profileProto?.preferredMuscleGroups ?? []).map(muscleGroupLabel),
      activeInjuries,
      gender: profileProto?.gender ?? "",
      catalogMuscles: MUSCLE_GROUP_OPTIONS.map((m) => ({ id: m.code, name: m.label })),
      nutrition,
    };
  } catch (error) {
    console.warn("[getProgressDashboardData] gRPC call failed:", error);
    return fallbackData;
  }
}
