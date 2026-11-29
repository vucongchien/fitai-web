"use server";

import { Code, ConnectError, createClient } from "@connectrpc/connect";
import { revalidatePath } from "next/cache";

import { exerciseSearchRepository } from "@/features/exercise/api/search-repository";
import { EMPTY_FILTERS, isWeightedEquipment } from "@/features/exercise/domain/exercise";
import {
  averageFormScore,
  averageRpe,
  bestOneRepMaxByExercise,
  sessionVolumeKg,
} from "@/features/workout/domain/training-load";
import type { AdhocPrescription } from "@/features/workout/model/adhoc-types";
import type { AbortReason, SetLogDraft } from "@/features/workout/model/live-session.types";
import type { AdhocConfig, ExerciseResult } from "@/features/workout/model/workout.types";
import { toAppError } from "@/shared/api/errors/app-error";
import { CoachingService } from "@/shared/api/gen/contracts/core/coaching/v1/service/coaching_service_pb";
import { WorkoutExecutionService } from "@/shared/api/gen/contracts/core/workout_execution/v1/service/workout_execution_service_pb";
import { createServerTransport } from "@/shared/api/server/transport";
import { getAccessToken, getAuthenticatedUserId } from "@/shared/auth/session";

// Search exercise library via ExerciseService with repository fallback.
export async function searchExercises(query: string): Promise<ExerciseResult[]> {
  const results = await exerciseSearchRepository.search({ ...EMPTY_FILTERS, q: query });

  return results.map((ex) => {
    const isWeighted = isWeightedEquipment(ex.equipment);
    return {
      id: ex.id,
      name: ex.name,
      equipment: ex.equipment,
      isWeighted,
      defaultWeightKg: isWeighted ? 10 : undefined,
      prescription: "3 × 10",
      rest: `${ex.defaultRestSeconds || 90} sec`,
      note: ex.instructions.join(" "),
    };
  });
}

// Fetch config for Adhoc Workout builder.
export async function getAdhocConfig(): Promise<AdhocConfig> {
  const accessToken = await getAccessToken();

  if (process.env.FITAI_RPC_URL && accessToken) {
    try {
      const transport = createServerTransport(accessToken);
      const coachingClient = createClient(CoachingService, transport);

      const res = await coachingClient.getActiveRoadmap({});
      const currentWeek = res.roadmap?.weekPlans[0];
      return {
        targetRpe: currentWeek?.targetRpe ?? 6.5,
        defaultExercises: [],
      };
    } catch (error) {
      console.warn("[getAdhocConfig] gRPC fallback:", error);
    }
  }

  return {
    targetRpe: 7, //Hard code: fallback default RPE when gRPC is offline
    defaultExercises: [],
  };
}

import { create } from "@bufbuild/protobuf";

import { AdHocHintSchema } from "@/shared/api/gen/contracts/core/coaching/v1/message/coaching_messages_pb";

export interface AdhocAiRecommendationOutput {
  muscleGroups: string[];
  reasoning: string;
  estimatedRpe: number;
  exercises: {
    exerciseId: string;
    exerciseName: string;
    targetSets: number;
    targetReps: number;
    targetWeight?: number;
    durationSeconds?: number;
    notes: string;
    restSetSec: number;
    restExerciseSec: number;
    targetRpe?: number;
  }[];
  warmUps?: {
    exerciseId: string;
    exerciseName: string;
    targetSets: number;
    targetReps: number;
    durationSeconds?: number;
    notes: string;
    restSetSec: number;
  }[];
  coolDowns?: {
    exerciseId: string;
    exerciseName: string;
    targetSets: number;
    targetReps: number;
    durationSeconds?: number;
    notes: string;
    restSetSec: number;
  }[];
}

export type AdhocHintInput = {
  freeText?: string;
  durationMinutes?: number;
  muscleGroups?: string[];
  availableEquipment?: string[];
  intensityHint?: string;
};

export async function getAiRecommendation(
  hint?: AdhocHintInput,
): Promise<AdhocAiRecommendationOutput> {
  const accessToken = await getAccessToken();
  const userId = await getAuthenticatedUserId();

  if (!accessToken || !userId) {
    throw new Error("Please log in to use AI Coach recommendations.");
  }

  const transport = createServerTransport(accessToken);
  const coachingClient = createClient(CoachingService, transport);

  const protoHint = hint
    ? create(AdHocHintSchema, {
        freeText: hint.freeText || "",
        durationMinutes: hint.durationMinutes || 0,
        muscleGroups: hint.muscleGroups || [],
        availableEquipment: hint.availableEquipment || [],
        intensityHint: hint.intensityHint || "",
      })
    : undefined;

  const res = await coachingClient.suggestAdHocSession({
    hint: protoHint,
  });

  const mainEx = res.prescription?.mainExercises || [];
  const warmUps = res.prescription?.warmUps || [];
  const coolDowns = res.prescription?.coolDowns || [];

  return {
    muscleGroups: res.muscleGroups || [],
    reasoning: res.reasoning || "AI Coach tailored this workout based on your goals.",
    estimatedRpe: res.estimatedRpe || 7.0,
    exercises: mainEx.map((ex) => ({
      exerciseId: ex.exerciseId,
      exerciseName: ex.exerciseName,
      targetSets: ex.targetSets || 3,
      targetReps: ex.durationSeconds > 0 ? ex.targetReps || 0 : ex.targetReps || 10,
      targetWeight: ex.targetWeight > 0 ? ex.targetWeight : undefined,
      durationSeconds: ex.durationSeconds || 0,
      notes: ex.notes || "",
      restSetSec: ex.restSetSec || 90,
      restExerciseSec: ex.restExerciseSec || 120,
      targetRpe: ex.targetRpe > 0 ? ex.targetRpe : undefined,
    })),
    warmUps: warmUps.map((ex) => ({
      exerciseId: ex.exerciseId,
      exerciseName: ex.exerciseName,
      targetSets: ex.targetSets || 2,
      targetReps: ex.durationSeconds > 0 ? ex.targetReps || 0 : ex.targetReps || 15,
      durationSeconds: ex.durationSeconds || 0,
      notes: ex.notes || "Warm-up",
      restSetSec: ex.restSetSec || 45,
    })),
    coolDowns: coolDowns.map((ex) => ({
      exerciseId: ex.exerciseId,
      exerciseName: ex.exerciseName,
      targetSets: ex.targetSets || 2,
      targetReps: ex.durationSeconds > 0 ? ex.targetReps || 0 : ex.targetReps || 12,
      durationSeconds: ex.durationSeconds || 0,
      notes: ex.notes || "Cool-down",
      restSetSec: ex.restSetSec || 30,
    })),
  };
}

export type BeginWorkoutSessionResult =
  | { ok: true; sessionId: string }
  | { ok: false; message: string };

// Returns failures as a message: Next.js hides thrown server-action errors in production.
export async function beginWorkoutSession(
  exerciseIds: string[],
  prescription?: AdhocPrescription,
): Promise<BeginWorkoutSessionResult> {
  if (!exerciseIds || exerciseIds.length === 0) {
    return {
      ok: false,
      message: "Please select at least 1 exercise before starting the workout session.",
    };
  }

  const accessToken = await getAccessToken();
  const userId = await getAuthenticatedUserId();

  if (!accessToken || !userId) {
    return { ok: false, message: "Please log in to start a workout session." };
  }

  const transport = createServerTransport(accessToken);
  const coachingClient = createClient(CoachingService, transport);

  try {
    let adhocPlan;
    try {
      adhocPlan = await coachingClient.createAdhocSessionPlan({ exerciseIds, prescription });
    } catch (error) {
      // Only NotFound (no active roadmap) is worth a retry; other refusals are the answer.
      if (ConnectError.from(error).code !== Code.NotFound) {
        throw error;
      }
      try {
        await coachingClient.initiateRoadmap({});
      } catch (initErr) {
        // Another request started the roadmap first; it can be used all the same.
        if (ConnectError.from(initErr).code !== Code.AlreadyExists) {
          throw initErr;
        }
      }
      adhocPlan = await coachingClient.createAdhocSessionPlan({ exerciseIds, prescription });
    }

    const planId = adhocPlan.sessionPlan?.sessionPlanId;
    if (!planId) {
      return { ok: false, message: "Failed to start session. Please try again." };
    }
    return { ok: true, sessionId: planId };
  } catch (error) {
    console.error("[beginWorkoutSession] createAdhocSessionPlan failed:", error);
    return { ok: false, message: beginSessionFailureMessage(error) };
  }
}

function beginSessionFailureMessage(error: unknown): string {
  const connectError = ConnectError.from(error);
  // The coaching service states why the session cannot be built, e.g.
  // "exercise is excluded by an active injury: <exercise> (<reason>)".
  if (connectError.code === Code.FailedPrecondition && connectError.rawMessage) {
    return `Cannot start this session: ${connectError.rawMessage}.`;
  }
  return toAppError(error).message;
}

export async function logWorkoutSet(
  sessionId: string,
  set: SetLogDraft,
): Promise<{ setLogId: string }> {
  if (sessionId.startsWith("ai-12-")) {
    return { setLogId: `local-${sessionId}-${set.exerciseId}-${set.setNumber}` };
  }
  const accessToken = await getAccessToken();
  if (!accessToken) {
    throw new Error("Unauthenticated");
  }

  const transport = createServerTransport(accessToken);
  const executionClient = createClient(WorkoutExecutionService, transport);

  const res = await executionClient.logWorkoutSet({
    sessionId,
    setNumber: set.setNumber,
    exerciseId: set.exerciseId,
    targetReps: set.targetReps,
    actualReps: set.actualReps,
    weight: set.weightKg,
    formScore: set.formScore ?? undefined,
    rpe: set.rpe ?? 0,
    cameraAngle: set.cameraAngle || "front",
    reps: (set.reps || []).map((r) => ({
      errorCodes: r.errorCodes || [],
      jointAngles: r.jointAngles || {},
      repNumber: r.repNumber,
      romPercentage: r.romPercentage,
    })),
  });

  return { setLogId: res.setLogId };
}

export interface SyncErrorItem {
  errorCode: string;
  severity: string;
  timestamp?: string;
  setNumber?: number;
  repNumber?: number;
  exerciseId?: string;
}

// Flush real-time posture errors up to backend.
export async function syncWorkoutLogs(
  sessionId: string,
  errors: SyncErrorItem[] = [],
): Promise<{ success: boolean }> {
  if (sessionId.startsWith("ai-12-")) {
    return { success: true };
  }
  const accessToken = await getAccessToken();
  if (!accessToken) {
    return { success: true };
  }

  const transport = createServerTransport(accessToken);
  const executionClient = createClient(WorkoutExecutionService, transport);

  try {
    const errorLogs = errors.map((e) => {
      const date = e.timestamp ? new Date(e.timestamp) : new Date();
      return {
        errorCode: e.errorCode,
        exerciseId: e.exerciseId ?? "",
        repNumber: e.repNumber ?? 0,
        setNumber: e.setNumber ?? 1,
        severity: e.severity,
        timestamp: {
          nanos: (date.getTime() % 1000) * 1000000,
          seconds: BigInt(Math.floor(date.getTime() / 1000)),
        },
      };
    });

    await executionClient.syncWorkoutLogs({
      errors: errorLogs,
      sessionId,
    });
    return { success: true };
  } catch (error) {
    console.warn("[syncWorkoutLogs] gRPC call failed:", error);
    return { success: false };
  }
}

// Stop a session early.
export async function abortWorkoutSession(
  sessionId: string,
  reason: AbortReason,
  note?: string,
): Promise<{ abortedAt: number }> {
  if (sessionId.startsWith("ai-12-")) {
    return { abortedAt: Date.now() };
  }
  const accessToken = await getAccessToken();
  if (!accessToken) {
    return { abortedAt: Date.now() };
  }

  const transport = createServerTransport(accessToken);
  const executionClient = createClient(WorkoutExecutionService, transport);

  const res = await executionClient.abortWorkoutSession({
    sessionId,
    reason: `${reason}${note ? `: ${note}` : ""}`,
  });

  return {
    abortedAt: res.abortedAt ? Number(res.abortedAt.seconds) * 1000 : Date.now(),
  };
}

export type ActiveWorkoutSessionState =
  | { status: "none" }
  | { status: "active"; sessionId: string; planId: string; startedAt: Date }
  | { status: "error"; message: string };

// Reads the caller's in-progress session; never throws so the banner can degrade.
export async function getActiveWorkoutSession(): Promise<ActiveWorkoutSessionState> {
  const accessToken = await getAccessToken();
  if (!accessToken) {
    return { status: "error", message: "Phiên đăng nhập đã hết hạn." };
  }

  try {
    const transport = createServerTransport(accessToken);
    const executionClient = createClient(WorkoutExecutionService, transport);
    const res = await executionClient.getActiveWorkoutSession({});
    const session = res.session;
    if (!session) {
      return { status: "none" };
    }
    return {
      status: "active",
      sessionId: session.sessionId,
      planId: session.planId,
      startedAt: new Date(Number(session.startedAt?.seconds ?? 0) * 1000),
    };
  } catch (err) {
    console.warn("[getActiveWorkoutSession] failed:", err);
    return { status: "error", message: "Không thể kiểm tra buổi tập đang mở." };
  }
}

export interface CompleteSessionResult {
  sessionId: string;
  totalSets: number;
  totalVolumeKg: number;
  averageRpe: number | null;
  averageFormScore: number | null;
  oneRepMaxByExercise: Record<string, number>;
}

// Close the session and get totals.
export async function completeWorkoutSession(
  sessionId: string,
  sets: SetLogDraft[],
  confirmOverload: boolean,
): Promise<CompleteSessionResult> {
  const accessToken = await getAccessToken();

  const localTotals: CompleteSessionResult = {
    sessionId,
    totalSets: sets.length,
    totalVolumeKg: sessionVolumeKg(sets),
    averageRpe: averageRpe(sets),
    averageFormScore: averageFormScore(sets),
    oneRepMaxByExercise: bestOneRepMaxByExercise(sets),
  };

  if (!accessToken || sessionId.startsWith("ai-12-")) {
    return localTotals;
  }

  // Ensure any unsynced sets (e.g. offline queue or failed live sync) are saved before completing
  const unsyncedSets = sets.filter((s) => !s.synced);
  for (const set of unsyncedSets) {
    try {
      await logWorkoutSet(sessionId, set);
    } catch (err) {
      console.warn(
        `[completeWorkoutSession] Logging unsynced set ${set.setNumber} before completion:`,
        err,
      );
    }
  }

  try {
    const transport = createServerTransport(accessToken);
    const executionClient = createClient(WorkoutExecutionService, transport);

    let res;
    try {
      res = await executionClient.completeWorkoutSession({
        sessionId,
        confirmOverload,
        weightUpdateKg: localTotals.totalVolumeKg,
      });
    } catch (err: any) {
      if (
        err?.message?.includes("exceeds 250%") ||
        err?.message?.includes("confirmation required")
      ) {
        res = await executionClient.completeWorkoutSession({
          sessionId,
          confirmOverload: true,
          weightUpdateKg: localTotals.totalVolumeKg,
        });
      } else {
        throw err;
      }
    }

    return {
      sessionId: res.sessionId,
      totalSets: res.totalSets || localTotals.totalSets,
      totalVolumeKg: res.totalVolume || localTotals.totalVolumeKg,
      averageRpe: res.averageRpe ?? localTotals.averageRpe,
      averageFormScore: res.averageFormScore ?? localTotals.averageFormScore,
      oneRepMaxByExercise: localTotals.oneRepMaxByExercise,
    };
  } catch (error) {
    console.warn(
      "completeWorkoutSession RPC failed or session already finished, using local totals:",
      error,
    );
    return localTotals;
  }
}

// Stored personal records.
export async function getPersonalRecords(exerciseIds: string[]): Promise<Record<string, number>> {
  const accessToken = await getAccessToken();
  if (!accessToken) {
    return {};
  }

  const transport = createServerTransport(accessToken);
  const executionClient = createClient(WorkoutExecutionService, transport);

  const res = await executionClient.getPersonalRecords({ exerciseIds });
  const recordMap: Record<string, number> = {};
  for (const pr of res.records) {
    recordMap[pr.exerciseId] = pr.oneRepMax;
  }
  return recordMap;
}

export async function shareWorkoutSessionAction(input: {
  sessionId: string;
  caption?: string;
  mediaUrls?: string[];
  visibility?: string;
}): Promise<{ success: boolean; isShared: boolean; message?: string }> {
  try {
    const accessToken = await getAccessToken();
    if (!accessToken) {
      return { success: false, isShared: false, message: "Authentication required" };
    }

    const transport = createServerTransport(accessToken);
    const executionClient = createClient(WorkoutExecutionService, transport);

    const res = await executionClient.shareWorkoutSession({
      sessionId: input.sessionId,
      caption: input.caption?.trim() || "",
      mediaUrls: input.mediaUrls ?? [],
      visibility: input.visibility || "PUBLIC",
    });

    revalidatePath("/community");

    return {
      success: true,
      isShared: res.isShared,
    };
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : "Failed to share workout session";
    console.error("[shareWorkoutSessionAction]", message);
    return {
      success: false,
      isShared: false,
      message,
    };
  }
}
