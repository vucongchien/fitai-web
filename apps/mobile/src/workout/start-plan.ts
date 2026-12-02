import { Code, ConnectError } from "@connectrpc/connect";
import { SessionPlanStatus } from "@fitai/contracts/contracts/core/coaching/v1/message/coaching_messages_pb";
import type {
  ActiveWorkoutSession,
  GetWorkoutSessionDetailResponse,
} from "@fitai/contracts/contracts/core/workout_execution/v1/message/workout_execution_messages_pb";

import type { MobileClients } from "../api/clients";

type StartClients = {
  coaching: Pick<MobileClients["coaching"], "getSessionPlan">;
  workouts: Pick<
    MobileClients["workouts"],
    "getActiveWorkoutSession" | "getWorkoutSessionDetail" | "startWorkoutSession"
  >;
};

function assertActive(signal: AbortSignal) {
  if (signal.aborted) throw new ConnectError("Session changed", Code.Canceled);
}

export async function startPlan(input: {
  clients: StartClients;
  userId: string;
  planId: string;
  signal: AbortSignal;
  allowRetry?: boolean;
}): Promise<
  | { kind: "ready"; session: GetWorkoutSessionDetailResponse }
  | { kind: "other-running"; session: ActiveWorkoutSession }
> {
  const { clients, userId, planId, signal } = input;
  assertActive(signal);

  async function ready(sessionId: string) {
    assertActive(signal);
    if (!sessionId) throw new ConnectError("The server did not return a session.", Code.Unknown);
    const session = await clients.workouts.getWorkoutSessionDetail({ sessionId }, { signal });
    assertActive(signal);
    if (
      session.sessionId !== sessionId ||
      session.userId !== userId ||
      session.planId !== planId ||
      session.status !== "IN_PROGRESS"
    )
      throw new ConnectError(
        "This workout is no longer ready to continue. Reload your running workout.",
        Code.FailedPrecondition,
      );
    return { kind: "ready" as const, session };
  }

  const active = await clients.workouts.getActiveWorkoutSession({}, { signal });
  assertActive(signal);
  if (active.session)
    return active.session.planId === planId
      ? ready(active.session.sessionId)
      : { kind: "other-running", session: active.session };

  const response = await clients.coaching.getSessionPlan({ sessionPlanId: planId }, { signal });
  assertActive(signal);
  const plan = response.sessionPlan;
  if (
    !plan ||
    plan.sessionPlanId !== planId ||
    plan.userId !== userId ||
    (plan.status !== SessionPlanStatus.PENDING &&
      !(input.allowRetry && plan.status === SessionPlanStatus.ABORTED))
  )
    throw new ConnectError(
      "This session plan is no longer available to start. Reload your plan.",
      Code.FailedPrecondition,
    );
  if (
    ![
      ...(plan.prescription?.warmUps ?? []),
      ...(plan.prescription?.mainExercises ?? []),
      ...(plan.prescription?.coolDowns ?? []),
    ].some((exercise) => exercise.exerciseId)
  )
    throw new ConnectError(
      "This session has no prescribed exercises yet.",
      Code.FailedPrecondition,
    );

  try {
    const started = await clients.workouts.startWorkoutSession({ planId }, { signal });
    assertActive(signal);
    return await ready(started.sessionId);
  } catch (cause) {
    assertActive(signal);
    // A lost start response can already have created the running workout.
    const current = await clients.workouts
      .getActiveWorkoutSession({}, { signal })
      .catch(() => undefined);
    assertActive(signal);
    if (current?.session?.planId === planId) return ready(current.session.sessionId);
    if (current?.session) return { kind: "other-running", session: current.session };
    throw cause;
  }
}
