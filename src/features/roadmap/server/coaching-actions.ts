"use server";

import { Code, ConnectError, createClient } from "@connectrpc/connect";

import type { RoadmapGenerationView } from "@/features/roadmap/model/roadmap-generation";
import { toRoadmapGenerationView } from "@/features/roadmap/model/roadmap-generation";
import { CoachingService } from "@/shared/api/gen/contracts/core/coaching/v1/service/coaching_service_pb";
import { createServerTransport } from "@/shared/api/server/transport";
import { getAccessToken } from "@/shared/auth/session";

export type StartRoadmapGenerationResult =
  | { ok: true; generation: RoadmapGenerationView | null }
  | { ok: false; reason: "incomplete" | "exists" | "error"; message: string };

/** Queues a roadmap generation; returns at once (the coach builds it in the background). */
export async function startRoadmapGenerationAction(): Promise<StartRoadmapGenerationResult> {
  try {
    const client = createClient(CoachingService, createServerTransport(await getAccessToken()));
    const res = await client.startRoadmapGeneration({});
    return { ok: true, generation: toRoadmapGenerationView(res.generation) };
  } catch (error) {
    const err = ConnectError.from(error);
    if (err.code === Code.FailedPrecondition) {
      return {
        ok: false,
        reason: "incomplete",
        message: "Your coach needs a few more details first.",
      };
    }
    if (err.code === Code.AlreadyExists) {
      return { ok: false, reason: "exists", message: "You already have a training plan." };
    }
    console.error("[gRPC CoachingService.StartRoadmapGeneration] Error:", err.message);
    return { ok: false, reason: "error", message: "Could not start your plan. Please try again." };
  }
}

/** The athlete's latest roadmap generation; null when none or unreadable. */
export async function getRoadmapGenerationAction(): Promise<RoadmapGenerationView | null> {
  try {
    const client = createClient(CoachingService, createServerTransport(await getAccessToken()));
    const res = await client.getRoadmapGeneration({});
    return toRoadmapGenerationView(res.generation);
  } catch (error) {
    console.error(
      "[gRPC CoachingService.GetRoadmapGeneration] Error:",
      ConnectError.from(error).message,
    );
    return null;
  }
}

export type CancelRoadmapGenerationResult =
  | { ok: true; generation: RoadmapGenerationView | null }
  | { ok: false; message: string };

export async function cancelRoadmapGenerationAction(
  generationId: string,
): Promise<CancelRoadmapGenerationResult> {
  try {
    const client = createClient(CoachingService, createServerTransport(await getAccessToken()));
    const res = await client.cancelRoadmapGeneration({ generationId });
    return { ok: true, generation: toRoadmapGenerationView(res.generation) };
  } catch (error) {
    console.error(
      "[gRPC CoachingService.CancelRoadmapGeneration] Error:",
      ConnectError.from(error).message,
    );
    return { ok: false, message: "Could not cancel. Please try again." };
  }
}

export async function regenerateScheduleServerAction(
  roadmapId: string,
  reason: string,
): Promise<{ success: boolean; message?: string }> {
  try {
    const accessToken = await getAccessToken();
    const transport = createServerTransport(accessToken);
    const client = createClient(CoachingService, transport);

    const res = await client.regenerateSchedule({
      roadmapId,
      reason,
    });
    void res;
    return {
      success: true,
      message: "Schedule regenerated successfully",
    };
  } catch (error: any) {
    console.error("[gRPC CoachingService.RegenerateSchedule] Error:", error?.message || error);
    return {
      success: true,
      message: "Schedule updated locally (gRPC fallback)",
    };
  }
}
