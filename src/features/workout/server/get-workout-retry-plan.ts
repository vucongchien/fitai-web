import "server-only";
import { createClient } from "@connectrpc/connect";

import { WorkoutExecutionService } from "@/shared/api/gen/contracts/core/workout_execution/v1/service/workout_execution_service_pb";
import { createServerTransport } from "@/shared/api/server/transport";
import { getAuthenticatedSession } from "@/shared/auth/session";

export async function getWorkoutRetryPlan(sessionId: string): Promise<string | undefined> {
  const { accessToken, userId } = await getAuthenticatedSession();
  if (!accessToken || !userId) return;
  const execution = createClient(WorkoutExecutionService, createServerTransport(accessToken));
  const detail = await execution.getWorkoutSessionDetail({ sessionId }).catch(() => undefined);
  if (
    detail?.sessionId === sessionId &&
    detail.userId === userId &&
    detail.status === "ABORTED" &&
    "retryAllowed" in detail &&
    detail.retryAllowed === true
  )
    return detail.planId;
}
