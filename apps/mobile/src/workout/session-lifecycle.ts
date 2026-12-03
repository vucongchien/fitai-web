import { Code, ConnectError } from "@connectrpc/connect";
import type { QueryClient } from "@tanstack/react-query";

import type { MobileClients } from "../api/clients";
import { mobileKeys } from "../api/query-keys";
import { isTransientFailure } from "../api/stream";
import { reportInjury, type InjuryDraft } from "../profile/injury-report";

export type EndWorkout =
  | { kind: "complete"; confirmOverload?: true }
  | { kind: "abort"; reason: "pain"; injury?: InjuryDraft }
  | { kind: "abort"; reason: "out-of-time" | "uncomfortable" | "user_cancelled" };
type EndResult =
  | { kind: "cancelled" }
  | { kind: "overload" }
  | { kind: "ended"; pain?: "none" | "saved" | "existing" | "unconfirmed" };

type FinishContext = {
  clients: {
    workouts: Pick<
      MobileClients["workouts"],
      "completeWorkoutSession" | "abortWorkoutSession" | "getWorkoutSessionDetail"
    >;
    profile: Parameters<typeof reportInjury>[0];
  };
  cache: Pick<QueryClient, "invalidateQueries" | "setQueryData">;
  sessionKey?: string;
  userId: string;
  sessionId: string;
  signal: AbortSignal;
  clearCamera: () => Promise<void>;
  clearRest: () => Promise<void>;
};

function requiresOverloadConfirmation(error: ConnectError) {
  if (error.code !== Code.FailedPrecondition) return false;
  const reason = error.metadata.get("fitai-error-reason");
  return (
    reason === "overload-confirmation-required" ||
    (reason === null &&
      error.rawMessage.includes(
        "training load exceeds 250% of recent average; user confirmation required",
      ))
  );
}

export async function finishWorkout(
  context: FinishContext,
  request: EndWorkout,
): Promise<EndResult> {
  const { clients, cache, sessionKey, userId, sessionId, signal } = context;
  if (signal.aborted) return { kind: "cancelled" };
  let rejection: unknown;
  try {
    if (request.kind === "complete") {
      await clients.workouts.completeWorkoutSession(
        { sessionId, confirmOverload: request.confirmOverload },
        { signal },
      );
    } else {
      await clients.workouts.abortWorkoutSession({ sessionId, reason: request.reason }, { signal });
    }
  } catch (failure) {
    if (signal.aborted) return { kind: "cancelled" };
    if (
      request.kind === "complete" &&
      !request.confirmOverload &&
      requiresOverloadConfirmation(ConnectError.from(failure))
    )
      return { kind: "overload" };
    if (!isTransientFailure(failure)) rejection = failure;
  }
  const detail = await clients.workouts.getWorkoutSessionDetail({ sessionId }, { signal });
  if (signal.aborted) return { kind: "cancelled" };
  if (detail.userId !== userId || detail.sessionId !== sessionId)
    throw new Error("The server returned a different workout.");
  if (!["COMPLETED", "ABORTED", "ANOMALOUS"].includes(detail.status))
    throw (
      rejection ??
      new Error("The session has not ended on the server. Reload and check your connection.")
    );

  await Promise.allSettled([context.clearCamera(), context.clearRest()]);
  if (signal.aborted) return { kind: "cancelled" };
  function invalidate(queryKey: readonly unknown[]) {
    void cache.invalidateQueries({ queryKey });
  }
  for (const key of [
    mobileKeys.activeWorkout,
    mobileKeys.workoutHistory,
    mobileKeys.personalRecords,
    mobileKeys.activeRoadmap,
  ])
    invalidate(key(sessionKey));

  if (request.kind !== "abort" || request.reason !== "pain") return { kind: "ended" };
  if (detail.status !== "ABORTED")
    throw new Error("The workout already ended. The pain report could not be recorded.");
  if (!request.injury) return { kind: "ended", pain: "none" };

  let pain: "saved" | "existing" | "unconfirmed";
  try {
    const history = await reportInjury(clients.profile, userId, request.injury, signal);
    if (signal.aborted) return { kind: "cancelled" };
    cache.setQueryData(mobileKeys.injuryHistory(sessionKey), history);
    pain = "saved";
  } catch (failure) {
    if (signal.aborted) return { kind: "cancelled" };
    pain = ConnectError.from(failure).code === Code.AlreadyExists ? "existing" : "unconfirmed";
    invalidate(mobileKeys.injuryHistory(sessionKey));
  }
  invalidate(mobileKeys.profile(sessionKey));
  invalidate(mobileKeys.generation(sessionKey));
  return { kind: "ended", pain };
}
