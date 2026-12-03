// @vitest-environment node
import { create } from "@bufbuild/protobuf";
import { Code, ConnectError } from "@connectrpc/connect";
import { describe, expect, it, vi } from "vitest";

import {
  ManualSession,
  manualSet,
  resolveSet,
  type DraftStore,
  type SetDraft,
} from "../../apps/mobile/src/workout/manual-session";
import {
  GetWorkoutSessionDetailResponseSchema,
  LogWorkoutSetVersionedResponseSchema,
  WorkoutSetDetailSchema,
  RepLogSchema,
} from "../../src/shared/api/gen/contracts/core/workout_execution/v1/message/workout_execution_messages_pb";

function setup() {
  const account = new AbortController();
  const request = manualSet({
    sessionId: "session-1",
    exerciseId: "squat",
    setNumber: 1,
    targetReps: 10,
    actualReps: 8,
    weight: 10,
    rpe: 7,
  });
  const state: { draft?: SetDraft; saved: boolean } = { saved: false };
  const draftStore: DraftStore = {
    read: vi.fn(async () => state.draft),
    write: vi.fn(async (_userId, draft) => {
      state.draft = draft;
    }),
    remove: vi.fn(async () => {
      state.draft = undefined;
    }),
    markRejected: vi.fn(async (_userId, saved) => {
      state.draft = { ...saved, state: "draft" };
    }),
  };
  const detail = () =>
    create(GetWorkoutSessionDetailResponseSchema, {
      sessionId: "session-1",
      userId: "athlete-1",
      status: "IN_PROGRESS",
      sets: state.saved
        ? [create(WorkoutSetDetailSchema, { ...request, id: "set-1", version: 1n })]
        : [],
    });
  const api = {
    getWorkoutSessionDetail: vi.fn(async () => detail()),
    logWorkoutSetVersioned: vi.fn(async () => {
      state.saved = true;
      return create(LogWorkoutSetVersionedResponseSchema, { setLogId: "set-1", version: 1n });
    }),
  };
  const controller = new ManualSession({
    userId: "athlete-1",
    sessionId: "session-1",
    api,
    drafts: draftStore,
    signal: account.signal,
  });
  return { account, request, state, api, draftStore, controller, detail };
}

describe("manual mobile workout", () => {
  it("replaces a manual set at exactly its captured version and reads it back", async () => {
    const { request, api, controller, state, detail } = setup();
    state.saved = true;
    const before = detail();
    before.sets[0]!.version = 4n;
    const changed = manualSet({ ...request, actualReps: 12 });
    const after = create(GetWorkoutSessionDetailResponseSchema, {
      ...before,
      sets: [{ ...before.sets[0]!, ...changed, version: 5n }],
    });
    api.getWorkoutSessionDetail.mockResolvedValueOnce(before).mockResolvedValueOnce(after);
    expect(await controller.update(changed, 4n)).toBe("confirmed");
    expect(api.logWorkoutSetVersioned).toHaveBeenCalledWith(
      { set: changed, expectedVersion: 4n },
      expect.anything(),
    );
    expect(state.draft).toBeUndefined();
  });
  it("does not overwrite a set edited by another client after the editor opened", async () => {
    const { request, api, controller, state } = setup();
    state.saved = true;
    await expect(controller.update(request, 2n)).rejects.toThrow("changed on the server");
    expect(api.logWorkoutSetVersioned).not.toHaveBeenCalled();
    expect(state.draft).toBeUndefined();
  });
  it("preserves AI data by rejecting a manual replacement before writing", async () => {
    const { request, api, controller, state, detail } = setup();
    state.saved = true;
    const saved = detail();
    saved.sets[0]!.formScore = 92;
    api.getWorkoutSessionDetail.mockResolvedValueOnce(saved);
    await expect(controller.update(request, 1n)).rejects.toThrow("AI-recorded");
    expect(api.logWorkoutSetVersioned).not.toHaveBeenCalled();
  });
  it("keeps the captured edit version across an ambiguous response", async () => {
    const { request, api, controller, state } = setup();
    state.saved = true;
    api.logWorkoutSetVersioned.mockRejectedValueOnce(new ConnectError("lost", Code.Unavailable));
    expect(await controller.update(request, 1n)).toBe("uncertain");
    expect(state.draft).toMatchObject({ state: "uncertain", expectedVersion: 1n });
    expect(api.logWorkoutSetVersioned).toHaveBeenCalledTimes(1);
  });
  it("does not coalesce different write versions even when their payloads match", async () => {
    const { request, controller } = setup();
    const createSet = controller.save(request);
    await expect(controller.update(request, 1n)).rejects.toThrow("different set");
    await createSet;
  });
  it("reconciles first and safely retries an unresolved conditional intent on user request", async () => {
    const { request, api, controller, state } = setup();
    api.logWorkoutSetVersioned.mockRejectedValueOnce(new ConnectError("Offline", Code.Unavailable));
    expect(await controller.save(request)).toBe("uncertain");
    expect(await controller.retry(state.draft!)).toBe("confirmed");
    expect(api.logWorkoutSetVersioned).toHaveBeenCalledTimes(2);
    expect(api.logWorkoutSetVersioned).toHaveBeenLastCalledWith(
      { set: request, expectedVersion: 0n },
      expect.anything(),
    );
    expect(state.draft).toBeUndefined();
  });

  it("does not resend when a delayed first request is already committed", async () => {
    const { request, api, controller, state } = setup();
    api.logWorkoutSetVersioned.mockRejectedValueOnce(new ConnectError("Offline", Code.Unavailable));
    await controller.save(request);
    state.saved = true;
    expect(await controller.retry(state.draft!)).toBe("confirmed");
    expect(api.logWorkoutSetVersioned).toHaveBeenCalledTimes(1);
  });

  it("rejects different concurrent requests instead of returning another set's success", async () => {
    const { request, api, controller } = setup();
    const first = controller.save(request);
    await expect(controller.save(manualSet({ ...request, actualReps: 9 }))).rejects.toThrow(
      "different set",
    );
    await first;
    expect(api.logWorkoutSetVersioned).toHaveBeenCalledTimes(1);
  });

  it("uses the versioned RPC and creates only at version zero", async () => {
    const { request, api, controller } = setup();
    await controller.save(request);
    expect(api.logWorkoutSetVersioned).toHaveBeenCalledWith(
      { set: request, expectedVersion: 0n },
      expect.anything(),
    );
  });

  it("keeps an editable draft when the server lacks the versioned RPC", async () => {
    const { request, state, api, controller } = setup();
    api.logWorkoutSetVersioned.mockRejectedValueOnce(
      new ConnectError("Unknown method", Code.Unimplemented),
    );
    await expect(controller.save(request)).rejects.toThrow("server needs an update");
    expect(state.draft?.state).toBe("draft");
    expect(api.logWorkoutSetVersioned).toHaveBeenCalledTimes(1);
  });

  it("does not confirm a later version even if its values match", () => {
    const { request, state, detail } = setup();
    state.saved = true;
    const result = detail();
    result.sets[0]!.version = 2n;
    expect(resolveSet({ request, expectedVersion: 0n, state: "uncertain" }, result)).toBe(
      "conflict",
    );
    expect(resolveSet({ request, state: "uncertain" }, result)).toBe("conflict");
  });

  it("discards conflicting local data only after re-reading an existing server set", async () => {
    const { request, state, controller, api } = setup();
    state.saved = true;
    state.draft = { request, expectedVersion: 2n, state: "uncertain" };
    await controller.useServerRecord(state.draft);
    expect(state.draft).toBeUndefined();
    expect(api.logWorkoutSetVersioned).not.toHaveBeenCalled();
  });

  it("keeps an unresolved draft when there is no server set to accept", async () => {
    const { request, state, controller } = setup();
    state.draft = { request, expectedVersion: 0n, state: "uncertain" };
    await expect(controller.useServerRecord(state.draft)).rejects.toThrow("server record changed");
    expect(state.draft).toBeDefined();
  });

  it("normalizes decimal input to the database precision before comparing results", () => {
    const { request } = setup();
    const rounded = manualSet({ ...request, weight: 10.123, rpe: 7.125 });
    expect(rounded.weight).toBe(10.12);
    expect(rounded.rpe).toBe(7.13);
  });
  it("persists the uncertain intent before sending and removes it only after read-back", async () => {
    const { request, state, api, controller } = setup();
    api.logWorkoutSetVersioned.mockImplementationOnce(async () => {
      expect(state.draft?.state).toBe("uncertain");
      state.saved = true;
      return create(LogWorkoutSetVersionedResponseSchema, { setLogId: "set-1" });
    });
    expect(await controller.save(request)).toBe("confirmed");
    expect(state.draft).toBeUndefined();
  });

  it("recovers a committed set after a lost response without resending", async () => {
    const { request, state, api, controller } = setup();
    api.logWorkoutSetVersioned.mockImplementationOnce(async () => {
      state.saved = true;
      throw new ConnectError("Lost response", Code.Unavailable);
    });
    expect(await controller.save(request)).toBe("confirmed");
    expect(api.logWorkoutSetVersioned).toHaveBeenCalledTimes(1);
  });

  it("keeps an unresolved set across attempts and never automatically replays it", async () => {
    const { request, state, api, controller } = setup();
    api.logWorkoutSetVersioned.mockRejectedValueOnce(new ConnectError("Offline", Code.Unavailable));
    expect(await controller.save(request)).toBe("uncertain");
    expect(state.draft?.request.actualReps).toBe(8);
    await expect(controller.save(request)).rejects.toThrow("Review the saved draft");
    expect(api.logWorkoutSetVersioned).toHaveBeenCalledTimes(1);
  });

  it("retains the draft when even the read-back fails", async () => {
    const { request, state, api, controller, detail } = setup();
    api.getWorkoutSessionDetail
      .mockResolvedValueOnce(detail())
      .mockRejectedValueOnce(new ConnectError("Offline", Code.Unavailable));
    await expect(controller.save(request)).rejects.toThrow("Offline");
    expect(state.draft?.state).toBe("uncertain");
  });

  it("does not overwrite a set already returned by the server", async () => {
    const { request, state, api, controller } = setup();
    state.saved = true;
    await expect(controller.save(request)).rejects.toThrow("already recorded");
    expect(api.logWorkoutSetVersioned).not.toHaveBeenCalled();
  });

  it("coalesces double taps into one write", async () => {
    const { request, api, controller } = setup();
    const first = controller.save(request);
    expect(controller.save(request)).toBe(first);
    await first;
    expect(api.logWorkoutSetVersioned).toHaveBeenCalledTimes(1);
  });

  it("stops before any RPC when the account changes", async () => {
    const { request, api, account, controller } = setup();
    account.abort();
    await expect(controller.save(request)).rejects.toMatchObject({ code: Code.Canceled });
    expect(api.logWorkoutSetVersioned).not.toHaveBeenCalled();
  });

  it("detects a conflicting server result instead of calling it saved", () => {
    const { request, state, detail } = setup();
    state.saved = true;
    const result = detail();
    result.sets[0]!.actualReps = 11;
    expect(resolveSet({ request, state: "uncertain" }, result)).toBe("conflict");
  });

  it("rejects invalid manual numbers and leaves form score absent", () => {
    const { request } = setup();
    expect(request.formScore).toBeUndefined();
    expect(() => manualSet({ ...request, actualReps: NaN })).toThrow("Repetitions");
    expect(() => manualSet({ ...request, weight: -1 })).toThrow("Weight");
    expect(() => manualSet({ ...request, rpe: 11 })).toThrow("Effort");
  });
});

describe("timed manual sets", () => {
  it("uses the distinct timed RPC and requires matching seconds in read-back", async () => {
    const { request, api, draftStore, account } = setup();
    const timed = manualSet({
      ...request,
      targetReps: 0,
      actualReps: 0,
      targetDurationSeconds: 30,
      actualDurationSeconds: 26,
    });
    api.getWorkoutSessionDetail
      .mockResolvedValueOnce(
        create(GetWorkoutSessionDetailResponseSchema, {
          sessionId: request.sessionId,
          userId: "athlete-1",
          status: "IN_PROGRESS",
        }),
      )
      .mockResolvedValueOnce(
        create(GetWorkoutSessionDetailResponseSchema, {
          sessionId: request.sessionId,
          userId: "athlete-1",
          status: "IN_PROGRESS",
          sets: [{ ...timed, version: 1n }],
        }),
      );
    const logTimedWorkoutSetVersioned = vi.fn(async () =>
      create(LogWorkoutSetVersionedResponseSchema, { version: 1n }),
    );
    const controller = new ManualSession({
      userId: "athlete-1",
      sessionId: request.sessionId,
      api: { ...api, logTimedWorkoutSetVersioned },
      drafts: draftStore,
      signal: account.signal,
    });
    expect(await controller.save(timed)).toBe("confirmed");
    expect(logTimedWorkoutSetVersioned).toHaveBeenCalledOnce();
    expect(api.logWorkoutSetVersioned).not.toHaveBeenCalled();
    expect(
      resolveSet(
        { request: timed, expectedVersion: 0n, state: "uncertain" },
        create(GetWorkoutSessionDetailResponseSchema, {
          sessionId: request.sessionId,
          sets: [{ ...timed, actualDurationSeconds: 25, version: 1n }],
        }),
      ),
    ).toBe("conflict");
  });
  it("keeps the draft on old servers and rejects mixed or invalid units", async () => {
    const { request, controller, state, api } = setup();
    const timed = manualSet({
      ...request,
      targetReps: 0,
      actualReps: 0,
      targetDurationSeconds: 30,
      actualDurationSeconds: 26,
    });
    await expect(controller.save(timed)).rejects.toThrow("server needs an update");
    expect(state.draft?.state).toBe("draft");
    expect(api.logWorkoutSetVersioned).not.toHaveBeenCalled();
    expect(() => manualSet({ ...timed, actualReps: 26 })).toThrow();
    expect(() => manualSet({ ...timed, actualDurationSeconds: 0 })).toThrow();
    expect(() => manualSet({ ...timed, actualDurationSeconds: 14401 })).toThrow();
  });
});

it("confirms camera telemetry from the server and detects altered AI results", () => {
  const { request } = setup();
  const camera = {
    ...request,
    formScore: 88,
    cameraAngle: "side",
    reps: [
      create(RepLogSchema, {
        repNumber: 1,
        romPercentage: 90,
        errorCodes: [],
        jointAngles: { knee: 92 },
      }),
    ],
  };
  const response = create(GetWorkoutSessionDetailResponseSchema, {
    sessionId: request.sessionId,
    sets: [{ ...camera, version: 1n }],
  });
  const draft: SetDraft = { request: camera, expectedVersion: 0n, state: "uncertain" };
  expect(resolveSet(draft, response)).toBe("confirmed");
  response.sets[0]!.reps = [
    create(RepLogSchema, { repNumber: 1, romPercentage: 90, jointAngles: { knee: 80 } }),
  ];
  expect(resolveSet(draft, response)).toBe("conflict");
});
