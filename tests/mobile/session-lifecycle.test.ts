import { create } from "@bufbuild/protobuf";
import { Code, ConnectError } from "@connectrpc/connect";
import { QueryClient } from "@tanstack/react-query";
import { expect, it, vi } from "vitest";

import { mobileKeys } from "../../apps/mobile/src/api/query-keys";
import { finishWorkout } from "../../apps/mobile/src/workout/session-lifecycle";
import {
  CompleteWorkoutSessionResponseSchema,
  AbortWorkoutSessionResponseSchema,
  GetWorkoutSessionDetailResponseSchema,
} from "../../src/shared/api/gen/contracts/core/workout_execution/v1/message/workout_execution_messages_pb";

function setup() {
  const controller = new AbortController();
  const cache = new QueryClient();
  const ending = create(GetWorkoutSessionDetailResponseSchema, {
    sessionId: "session-1",
    userId: "athlete-a",
    status: "COMPLETED",
  });
  const context = {
    clients: {
      workouts: {
        completeWorkoutSession: vi.fn(async () => create(CompleteWorkoutSessionResponseSchema)),
        abortWorkoutSession: vi.fn(async () => create(AbortWorkoutSessionResponseSchema)),
        getWorkoutSessionDetail: vi.fn(async () => ending),
      },
      profile: { getInjuryHistory: vi.fn(), reportInjury: vi.fn() },
    },
    cache,
    sessionKey: "athlete-a:1",
    userId: "athlete-a",
    sessionId: "session-1",
    signal: controller.signal,
    clearCamera: vi.fn(async () => undefined),
    clearRest: vi.fn(async () => undefined),
  };
  return { context, controller, ending, invalidate: vi.spyOn(cache, "invalidateQueries") };
}

it("reconciles a lost completion and invalidates only the originating account", async () => {
  const { context, invalidate } = setup();
  context.clients.workouts.completeWorkoutSession.mockRejectedValueOnce(
    new ConnectError("offline", Code.Unavailable),
  );
  await expect(finishWorkout(context, { kind: "complete" })).resolves.toEqual({ kind: "ended" });
  expect(invalidate.mock.calls.map(([filter]) => filter?.queryKey)).toEqual([
    mobileKeys.activeWorkout(context.sessionKey),
    mobileKeys.workoutHistory(context.sessionKey),
    mobileKeys.personalRecords(context.sessionKey),
    mobileKeys.activeRoadmap(context.sessionKey),
  ]);
});

it("ignores a detail response after the originating account has ended", async () => {
  const { context, controller, ending, invalidate } = setup();
  context.clients.workouts.getWorkoutSessionDetail.mockImplementationOnce(async () => {
    controller.abort();
    return ending;
  });
  await expect(finishWorkout(context, { kind: "complete" })).resolves.toEqual({
    kind: "cancelled",
  });
  expect(invalidate).not.toHaveBeenCalled();
  expect(context.clearCamera).not.toHaveBeenCalled();
});

it("recognizes overload independently of the localized error message", async () => {
  const { context } = setup();
  context.clients.workouts.completeWorkoutSession.mockRejectedValueOnce(
    new ConnectError("Cần xác nhận", Code.FailedPrecondition, {
      "fitai-error-reason": "overload-confirmation-required",
    }),
  );
  await expect(finishWorkout(context, { kind: "complete" })).resolves.toEqual({ kind: "overload" });
  expect(context.clients.workouts.getWorkoutSessionDetail).not.toHaveBeenCalled();
});

it("surfaces the server's rejection when the session is still running", async () => {
  const { context, ending } = setup();
  const rejection = new ConnectError("no sets logged", Code.FailedPrecondition);
  context.clients.workouts.completeWorkoutSession.mockRejectedValueOnce(rejection);
  ending.status = "IN_PROGRESS";
  await expect(finishWorkout(context, { kind: "complete" })).rejects.toBe(rejection);
});

it("explains a dropped connection when the session is still running", async () => {
  const { context, ending } = setup();
  context.clients.workouts.completeWorkoutSession.mockRejectedValueOnce(
    new ConnectError("offline", Code.Unavailable),
  );
  ending.status = "IN_PROGRESS";
  await expect(finishWorkout(context, { kind: "complete" })).rejects.toThrow(
    "The session has not ended on the server. Reload and check your connection.",
  );
});
