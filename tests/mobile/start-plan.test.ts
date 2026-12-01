// @vitest-environment node
import { create } from "@bufbuild/protobuf";
import { Code, ConnectError } from "@connectrpc/connect";
import { describe, expect, it, vi } from "vitest";

import { startPlan } from "../../apps/mobile/src/workout/start-plan";
import {
  GetSessionPlanResponseSchema,
  SessionPlanStatus,
} from "../../src/shared/api/gen/contracts/core/coaching/v1/message/coaching_messages_pb";
import {
  GetActiveWorkoutSessionResponseSchema,
  GetWorkoutSessionDetailResponseSchema,
  StartWorkoutSessionResponseSchema,
} from "../../src/shared/api/gen/contracts/core/workout_execution/v1/message/workout_execution_messages_pb";

function setup() {
  const account = new AbortController();
  const detail = create(GetWorkoutSessionDetailResponseSchema, {
    sessionId: "session-1",
    userId: "athlete",
    planId: "plan-1",
    status: "IN_PROGRESS",
  });
  const plan = create(GetSessionPlanResponseSchema, {
    sessionPlan: {
      sessionPlanId: "plan-1",
      userId: "athlete",
      status: SessionPlanStatus.PENDING,
      prescription: { mainExercises: [{ exerciseId: "squat", targetSets: 3, targetReps: 8 }] },
    },
  });
  const active = create(GetActiveWorkoutSessionResponseSchema);
  const clients = {
    coaching: { getSessionPlan: vi.fn(async () => plan) },
    workouts: {
      getActiveWorkoutSession: vi.fn(async () => active),
      getWorkoutSessionDetail: vi.fn(async () => detail),
      startWorkoutSession: vi.fn(async () =>
        create(StartWorkoutSessionResponseSchema, { sessionId: "session-1" }),
      ),
    },
  };
  const run = () =>
    startPlan({ clients, signal: account.signal, userId: "athlete", planId: "plan-1" });
  return { run, clients, detail, plan, account, active };
}

describe("starting a mobile planned workout", () => {
  it("preserves a finished-plan rejection and never replays the start", async () => {
    const { run, clients } = setup();
    clients.workouts.startWorkoutSession.mockRejectedValueOnce(
      new ConnectError("This plan already has a finished execution.", Code.AlreadyExists),
    );
    await expect(run()).rejects.toMatchObject({ code: Code.AlreadyExists });
    expect(clients.workouts.startWorkoutSession).toHaveBeenCalledTimes(1);
  });
  it("revalidates the pending plan and uses its ID only in StartWorkoutSession", async () => {
    const { run, clients } = setup();
    expect(await run()).toMatchObject({
      kind: "ready",
      session: { sessionId: "session-1", planId: "plan-1" },
    });
    expect(clients.coaching.getSessionPlan).toHaveBeenCalledWith(
      { sessionPlanId: "plan-1" },
      expect.anything(),
    );
    expect(clients.workouts.startWorkoutSession).toHaveBeenCalledExactlyOnceWith(
      { planId: "plan-1" },
      expect.anything(),
    );
  });
  it("resumes the same plan without issuing another start", async () => {
    const { run, clients, active } = setup();
    active.session = create(GetActiveWorkoutSessionResponseSchema, {
      session: { sessionId: "session-1", planId: "plan-1" },
    }).session;
    expect((await run()).kind).toBe("ready");
    expect(clients.coaching.getSessionPlan).not.toHaveBeenCalled();
    expect(clients.workouts.startWorkoutSession).not.toHaveBeenCalled();
  });
  it("offers another running workout without replacing it or starting the selected plan", async () => {
    const { run, clients, active } = setup();
    active.session = create(GetActiveWorkoutSessionResponseSchema, {
      session: { sessionId: "other-session", planId: "other-plan" },
    }).session;
    expect(await run()).toMatchObject({
      kind: "other-running",
      session: { sessionId: "other-session" },
    });
    expect(clients.workouts.startWorkoutSession).not.toHaveBeenCalled();
  });
  it("reconciles a lost start response without a second write", async () => {
    const { run, clients } = setup();
    clients.workouts.getActiveWorkoutSession
      .mockResolvedValueOnce(create(GetActiveWorkoutSessionResponseSchema))
      .mockResolvedValueOnce(
        create(GetActiveWorkoutSessionResponseSchema, {
          session: { sessionId: "session-1", planId: "plan-1" },
        }),
      );
    clients.workouts.startWorkoutSession.mockRejectedValueOnce(
      new ConnectError("lost", Code.Unavailable),
    );
    expect((await run()).kind).toBe("ready");
    expect(clients.workouts.startWorkoutSession).toHaveBeenCalledTimes(1);
  });
  it.each([SessionPlanStatus.COMPLETED, SessionPlanStatus.ABORTED, SessionPlanStatus.SKIPPED])(
    "does not start a plan that is no longer pending (%s)",
    async (status) => {
      const { run, plan, clients } = setup();
      plan.sessionPlan!.status = status;
      await expect(run()).rejects.toMatchObject({ code: Code.FailedPrecondition });
      expect(clients.workouts.startWorkoutSession).not.toHaveBeenCalled();
    },
  );
  it("does not start a foreign or empty plan", async () => {
    const { run, plan, clients } = setup();
    plan.sessionPlan!.userId = "other";
    await expect(run()).rejects.toMatchObject({ code: Code.FailedPrecondition });
    plan.sessionPlan!.userId = "athlete";
    plan.sessionPlan!.prescription!.mainExercises = [];
    await expect(run()).rejects.toMatchObject({ code: Code.FailedPrecondition });
    expect(clients.workouts.startWorkoutSession).not.toHaveBeenCalled();
  });
  it("fails closed when a successful reply has no session ID", async () => {
    const { run, clients } = setup();
    clients.workouts.startWorkoutSession.mockResolvedValueOnce(
      create(StartWorkoutSessionResponseSchema),
    );
    await expect(run()).rejects.toMatchObject({ code: Code.Unknown });
    expect(clients.workouts.getWorkoutSessionDetail).not.toHaveBeenCalled();
  });
  it("ignores an account cancellation before the write", async () => {
    const { run, clients, plan, account } = setup();
    clients.coaching.getSessionPlan.mockImplementationOnce(async () => {
      account.abort();
      return plan;
    });
    await expect(run()).rejects.toMatchObject({ code: Code.Canceled });
    expect(clients.workouts.startWorkoutSession).not.toHaveBeenCalled();
  });
  it("never reports a ready session for a foreign account", async () => {
    const { run, detail } = setup();
    detail.userId = "other";
    await expect(run()).rejects.toMatchObject({ code: Code.FailedPrecondition });
  });
});
