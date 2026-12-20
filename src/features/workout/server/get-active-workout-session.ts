import "server-only";
import { timestampMs } from "@bufbuild/protobuf/wkt";
import { createClient } from "@connectrpc/connect";

import { WorkoutExecutionService } from "@/shared/api/gen/contracts/core/workout_execution/v1/service/workout_execution_service_pb";
import { createServerTransport } from "@/shared/api/server/transport";
import { getAccessToken } from "@/shared/auth/session";

export type ActiveWorkoutSessionState =
  | { status: "none" }
  | { status: "active"; sessionId: string; planId: string; startedAtMs?: number }
  | { status: "error"; message: string };

// Never throws, so the conflict banner degrades instead of breaking the page.
export async function getActiveWorkoutSession(): Promise<ActiveWorkoutSessionState> {
  const accessToken = await getAccessToken();
  if (!accessToken) {
    return { status: "error", message: "Your session has expired. Please sign in again." };
  }

  try {
    const executionClient = createClient(
      WorkoutExecutionService,
      createServerTransport(accessToken),
    );
    const { session } = await executionClient.getActiveWorkoutSession({});
    if (!session) {
      return { status: "none" };
    }
    return {
      status: "active",
      sessionId: session.sessionId,
      planId: session.planId,
      startedAtMs: session.startedAt ? timestampMs(session.startedAt) : undefined,
    };
  } catch (error) {
    console.warn("[getActiveWorkoutSession] failed:", error);
    return { status: "error", message: "We couldn't check your current workout." };
  }
}
