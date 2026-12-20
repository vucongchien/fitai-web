import { Code, ConnectError, createClient } from "@connectrpc/connect";
import { cookies } from "next/headers";
import { cache } from "react";

import {
  getSubmittedSoloParticipant,
  isActiveSoloMatch,
  mapProtoMatchToSummary,
  startedBeforeMatch,
} from "@/features/solo-match/domain/match-state";
import type { SoloMatchSummary } from "@/features/solo-match/model/solo-match.types";
import { liveSessionHref } from "@/features/workout/model/active-session-conflict";
import type { CoachingStyle } from "@/features/workout/model/live-session.types";
import { getActiveWorkoutSession } from "@/features/workout/server/get-active-workout-session";
import { CoachingService } from "@/shared/api/gen/contracts/core/coaching/v1/service/coaching_service_pb";
import { SoloMatchService } from "@/shared/api/gen/contracts/core/solo_match/v1/service/solo_match_service_pb";
import { WorkoutExecutionService } from "@/shared/api/gen/contracts/core/workout_execution/v1/service/workout_execution_service_pb";
import { ProfileService } from "@/shared/api/gen/contracts/supporting/profile/v1/service/profile_service_pb";
import { createServerTransport } from "@/shared/api/server/transport";
import { normalizeCoachingStyle } from "@/shared/motion/rule-parser";

const getChallengeSession = cache(async () => {
  const cookieStore = await cookies();
  const accessToken = cookieStore.get("fitai_access_token")?.value;
  const currentUserId = cookieStore.get("fitai_user_id")?.value ?? "";
  const client =
    process.env.FITAI_RPC_URL && accessToken
      ? createClient(SoloMatchService, createServerTransport(accessToken))
      : null;
  return { client, currentUserId };
});

export async function getChallengeLobbyData() {
  const { client, currentUserId } = await getChallengeSession();
  if (!client) return { activeMatch: null, currentUserId };
  try {
    const { match } = await client.getActiveMatch({});
    return { activeMatch: match ? mapProtoMatchToSummary(match) : null, currentUserId };
  } catch (error) {
    if (ConnectError.from(error).code !== Code.NotFound) {
      console.warn("[Solo Match] Could not check active match", error);
    }
    return { activeMatch: null, currentUserId };
  }
}

export async function getChallengeHistory() {
  const { client, currentUserId } = await getChallengeSession();
  if (!client) return { currentUserId, matches: [] };
  try {
    const { matches } = await client.getMatchHistory({ pageSize: 15, pageToken: "" });
    return { currentUserId, matches: matches.map((match) => mapProtoMatchToSummary(match)) };
  } catch (error) {
    console.warn("[Solo Match] Could not load match history", error);
    return { currentUserId, matches: null };
  }
}

export interface SoloMatchSessionPageData {
  /** Why the coach refused this exercise (e.g. an active injury); the duel must not start. */
  blockedReason?: string;
  coachingStyle?: CoachingStyle;
  currentUserId: string;
  dialogueEngineUrl?: string;
  match: SoloMatchSummary | null;
  onnxPoseUrl: string;
  onnxReidUrl: string;
  planId: string;
  recommendedCameraAngle: string;
  /** A workout opened before this match; the referee refuses the player until it ends. */
  unfinishedWorkout?: { continueHref?: string; sessionId: string };
}

export interface SoloMatchResultPageData {
  currentUserId: string;
  match: SoloMatchSummary | null;
  loadError?: "temporary";
}

// Read-only: the result page only shows the match, so it must not create a
// session plan the way the arena does.
export async function getSoloMatchResultData(matchId: string): Promise<SoloMatchResultPageData> {
  const { client, currentUserId } = await getChallengeSession();
  if (!matchId || !client) {
    return { currentUserId, match: null };
  }

  try {
    const matchRes = await client.getMatch({ matchId });
    return {
      currentUserId,
      match: matchRes.match ? mapProtoMatchToSummary(matchRes.match) : null,
    };
  } catch (error) {
    const { code } = ConnectError.from(error);
    if (code === Code.Unavailable || code === Code.DeadlineExceeded) {
      console.warn("[Solo Match] Result lookup temporarily unavailable", { matchId, code });
      return { currentUserId, match: null, loadError: "temporary" };
    }
    return { currentUserId, match: null };
  }
}

export async function getSoloMatchSessionData(matchId: string): Promise<SoloMatchSessionPageData> {
  const cookieStore = await cookies();
  const accessToken = cookieStore.get("fitai_access_token")?.value;
  const currentUserId = cookieStore.get("fitai_user_id")?.value ?? "";

  const defaultResult: SoloMatchSessionPageData = {
    currentUserId,
    match: null,
    onnxPoseUrl: "",
    onnxReidUrl: "",
    planId: `solo-${matchId || "default"}`,
    recommendedCameraAngle: "side",
  };

  if (!matchId || !process.env.FITAI_RPC_URL || !accessToken) {
    return defaultResult;
  }

  try {
    const transport = createServerTransport(accessToken);
    const soloClient = createClient(SoloMatchService, transport);
    const [matchRes, openSession] = await Promise.all([
      soloClient.getMatch({ matchId }),
      getActiveWorkoutSession(),
    ]);

    if (!matchRes.match) {
      return defaultResult;
    }

    const match = mapProtoMatchToSummary(matchRes.match, Date.now());
    if (!isActiveSoloMatch(match) || getSubmittedSoloParticipant(match, currentUserId)) {
      return { ...defaultResult, match };
    }
    if (openSession.status === "active" && startedBeforeMatch(openSession.startedAtMs, match)) {
      return {
        ...defaultResult,
        match,
        unfinishedWorkout: {
          continueHref: liveSessionHref(openSession.planId),
          sessionId: openSession.sessionId,
        },
      };
    }
    // Re-entry must reuse the open session's plan: the referee refuses a different plan id.
    const openPlanId = openSession.status === "active" ? openSession.planId : "";
    const { exerciseId } = match;
    const [profile, motion, plan] = await Promise.allSettled([
      createClient(ProfileService, transport).getProfile({}),
      exerciseId
        ? createClient(WorkoutExecutionService, transport).getMotionSpecification({
            coachPersonality: "default",
            exerciseId,
          })
        : undefined,
      exerciseId && currentUserId && !openPlanId
        ? createClient(CoachingService, transport).createAdhocSessionPlan({
            exerciseIds: [exerciseId],
          })
        : undefined,
    ]);

    if (motion.status === "rejected") {
      console.warn(`[Solo Match] Failed to fetch MotionSpec for ${exerciseId}`, motion.reason);
    }
    const spec = motion.status === "fulfilled" ? motion.value : undefined;
    const sessionPlan = plan.status === "fulfilled" ? plan.value?.sessionPlan : undefined;
    const planError = plan.status === "rejected" ? ConnectError.from(plan.reason) : undefined;

    return {
      blockedReason:
        planError?.code === Code.FailedPrecondition
          ? planError.rawMessage || "This exercise cannot be trained right now."
          : undefined,
      coachingStyle: normalizeCoachingStyle(
        profile.status === "fulfilled" ? profile.value.coachStyle : undefined,
      ),
      currentUserId,
      dialogueEngineUrl: spec?.dialogueEngineUrl,
      match:
        match.status === "PENDING_READY"
          ? mapProtoMatchToSummary(matchRes.match, Date.now())
          : match,
      onnxPoseUrl: spec?.onnxPoseUrl || "",
      onnxReidUrl: spec?.onnxReidUrl || "",
      planId: openPlanId || sessionPlan?.sessionPlanId || `solo-${matchId}-${currentUserId}`,
      recommendedCameraAngle: spec?.recommendedCameraAngle || "side",
    };
  } catch {
    return defaultResult;
  }
}
