import { create, toBinary } from "@bufbuild/protobuf";
import { Code, ConnectError, type Client } from "@connectrpc/connect";
import {
  LogWorkoutSetRequestSchema,
  type GetWorkoutSessionDetailResponse,
  type LogWorkoutSetRequest,
  type WorkoutSetDetail,
} from "@fitai/contracts/contracts/core/workout_execution/v1/message/workout_execution_messages_pb";
import type { WorkoutExecutionService } from "@fitai/contracts/contracts/core/workout_execution/v1/service/workout_execution_service_pb";

export type SetDraft = {
  request: LogWorkoutSetRequest;
  expectedVersion?: bigint;
  state: "draft" | "uncertain";
};
export interface DraftStore {
  read(userId: string, sessionId: string, signal: AbortSignal): Promise<SetDraft | undefined>;
  write(userId: string, draft: SetDraft, signal: AbortSignal): Promise<void>;
  remove(userId: string, draft: SetDraft, signal: AbortSignal): Promise<void>;
  markRejected(userId: string, draft: SetDraft, signal: AbortSignal): Promise<void>;
}

type WorkoutApi = Pick<
  Client<typeof WorkoutExecutionService>,
  "logWorkoutSetVersioned" | "getWorkoutSessionDetail"
> &
  Partial<Pick<Client<typeof WorkoutExecutionService>, "logTimedWorkoutSetVersioned">>;
export type SetResolution = "confirmed" | "conflict" | "uncertain";

function assertActive(signal: AbortSignal) {
  if (signal.aborted) throw new ConnectError("Session changed", Code.Canceled);
}

function sameRequest(left: LogWorkoutSetRequest, right: LogWorkoutSetRequest) {
  const leftBytes = toBinary(LogWorkoutSetRequestSchema, left);
  const rightBytes = toBinary(LogWorkoutSetRequestSchema, right);
  return (
    leftBytes.length === rightBytes.length &&
    leftBytes.every((value, index) => value === rightBytes[index])
  );
}

export function manualSet(input: {
  sessionId: string;
  exerciseId: string;
  setNumber: number;
  targetReps: number;
  actualReps: number;
  targetDurationSeconds?: number;
  actualDurationSeconds?: number;
  weight: number;
  rpe: number;
}): LogWorkoutSetRequest {
  if (
    !input.sessionId ||
    !input.exerciseId ||
    !Number.isInteger(input.setNumber) ||
    input.setNumber < 1
  )
    throw new Error("Choose a session, exercise and set first.");
  if (input.targetDurationSeconds || input.actualDurationSeconds) {
    if (input.targetReps !== 0 || input.actualReps !== 0)
      throw new Error("Timed sets cannot also contain repetitions.");
    for (const seconds of [input.targetDurationSeconds, input.actualDurationSeconds])
      if (!Number.isInteger(seconds) || !seconds || seconds < 1 || seconds > 14400)
        throw new Error("Duration must be a whole number from 1 to 14400 seconds.");
  }
  for (const reps of [input.actualReps, input.targetReps])
    if (!Number.isInteger(reps) || reps < 0 || reps > 1000)
      throw new Error("Repetitions must be a whole number from 0 to 1000.");
  if (!Number.isFinite(input.weight) || input.weight < 0 || input.weight > 1000)
    throw new Error("Weight must be between 0 and 1000 kg.");
  if (!Number.isFinite(input.rpe) || input.rpe < 0 || input.rpe > 10)
    throw new Error("Effort must be between 0 and 10; use 0 when unrated.");
  return create(LogWorkoutSetRequestSchema, {
    ...input,
    weight: Number(input.weight.toFixed(2)),
    rpe: Number(input.rpe.toFixed(2)),
  });
}

function sameSet(request: LogWorkoutSetRequest, saved: WorkoutSetDetail) {
  return (
    request.actualDurationSeconds === (saved.actualDurationSeconds ?? 0) &&
    request.targetDurationSeconds === (saved.targetDurationSeconds ?? 0) &&
    request.actualReps === saved.actualReps &&
    request.targetReps === saved.targetReps &&
    Math.abs(request.weight - saved.weight) < 0.001 &&
    Math.abs(request.rpe - saved.rpe) < 0.001 &&
    (request.formScore === undefined
      ? saved.formScore === undefined
      : saved.formScore !== undefined && Math.abs(request.formScore - saved.formScore) < 0.01) &&
    request.reps.length === saved.reps.length &&
    request.reps.every((rep, index) => {
      const other = saved.reps[index];
      return (
        other &&
        rep.repNumber === other.repNumber &&
        Math.abs(rep.romPercentage - other.romPercentage) < 0.01 &&
        [...rep.errorCodes].sort().join("|") === [...other.errorCodes].sort().join("|") &&
        Object.keys(rep.jointAngles).length === Object.keys(other.jointAngles).length &&
        Object.entries(rep.jointAngles).every(
          ([name, angle]) =>
            other.jointAngles[name] !== undefined &&
            Math.abs(angle - other.jointAngles[name]!) < 0.001,
        )
      );
    }) &&
    saved.cameraAngle === request.cameraAngle
  );
}

export function resolveSet(
  draft: SetDraft,
  detail: GetWorkoutSessionDetailResponse,
): SetResolution {
  if (draft.request.sessionId !== detail.sessionId)
    throw new Error("Session does not match draft.");
  const saved = detail.sets.find(
    (set) =>
      set.exerciseId === draft.request.exerciseId && set.setNumber === draft.request.setNumber,
  );
  if (!saved) return "uncertain";
  if (saved.version < 1n) return "conflict";
  if (draft.expectedVersion !== undefined && saved.version === draft.expectedVersion)
    return "uncertain";
  if (draft.expectedVersion === undefined || saved.version !== draft.expectedVersion + 1n)
    return "conflict";
  return sameSet(draft.request, saved) ? "confirmed" : "conflict";
}

export class ManualSession {
  private pending?: {
    request: LogWorkoutSetRequest;
    expectedVersion?: bigint;
    promise: Promise<SetResolution>;
  };

  constructor(
    private readonly options: {
      userId: string;
      sessionId: string;
      signal: AbortSignal;
      api: WorkoutApi;
      drafts: DraftStore;
    },
  ) {}

  async reconcile(draft: SetDraft): Promise<SetResolution> {
    const { signal, api, drafts, userId, sessionId } = this.options;
    assertActive(signal);
    if (draft.request.sessionId !== sessionId) throw new Error("Session does not match draft.");
    const detail = await api.getWorkoutSessionDetail({ sessionId }, { signal });
    assertActive(signal);
    if (detail.userId !== userId) throw new Error("This workout belongs to another account.");
    const resolution = resolveSet(draft, detail);
    if (resolution === "confirmed") await drafts.remove(userId, draft, signal);
    return resolution;
  }

  async useServerRecord(draft: SetDraft): Promise<void> {
    const { signal, api, drafts, userId, sessionId } = this.options;
    assertActive(signal);
    const detail = await api.getWorkoutSessionDetail({ sessionId }, { signal });
    assertActive(signal);
    if (detail.userId !== userId) throw new Error("This workout belongs to another account.");
    if (resolveSet(draft, detail) !== "conflict")
      throw new Error("The server record changed. Reload the workout before reviewing this draft.");
    await drafts.remove(userId, draft, signal);
  }

  save(request: LogWorkoutSetRequest): Promise<SetResolution> {
    return this.exclusive(request, 0n, () => this.saveOnce(request, 0n));
  }

  update(request: LogWorkoutSetRequest, expectedVersion: bigint): Promise<SetResolution> {
    if (expectedVersion < 1n)
      return Promise.reject(new Error("Reload this set before editing it."));
    return this.exclusive(request, expectedVersion, () => this.saveOnce(request, expectedVersion));
  }

  retry(draft: SetDraft): Promise<SetResolution> {
    return this.exclusive(draft.request, draft.expectedVersion, async () => {
      const { userId, sessionId, signal, drafts } = this.options;
      assertActive(signal);
      if (draft.expectedVersion === undefined)
        throw new Error("This older draft needs review before it can be sent safely.");
      const stored = await drafts.read(userId, sessionId, signal);
      if (
        !stored ||
        stored.expectedVersion !== draft.expectedVersion ||
        !sameRequest(stored.request, draft.request)
      )
        throw new Error("Your saved draft changed. Reload the workout.");
      if (stored.state !== "uncertain")
        throw new Error("Review your editable draft before recording it.");
      const resolution = await this.reconcile(draft);
      if (resolution !== "uncertain") return resolution;
      return this.attempt(draft);
    });
  }

  private exclusive(
    request: LogWorkoutSetRequest,
    expectedVersion: bigint | undefined,
    operation: () => Promise<SetResolution>,
  ) {
    if (this.pending) {
      if (
        this.pending.expectedVersion === expectedVersion &&
        sameRequest(this.pending.request, request)
      )
        return this.pending.promise;
      return Promise.reject(
        new Error("A different set is being recorded. Wait for confirmation first."),
      );
    }
    const promise = operation();
    this.pending = { request, expectedVersion, promise };
    void promise.then(
      () => {
        if (this.pending?.promise === promise) this.pending = undefined;
      },
      () => {
        if (this.pending?.promise === promise) this.pending = undefined;
      },
    );
    return promise;
  }

  private async saveOnce(
    request: LogWorkoutSetRequest,
    expectedVersion: bigint,
  ): Promise<SetResolution> {
    const { userId, sessionId, signal, drafts, api } = this.options;
    assertActive(signal);
    if (request.sessionId !== sessionId) throw new Error("Session does not match draft.");
    if ((await drafts.read(userId, sessionId, signal))?.state === "uncertain")
      throw new Error("Review the saved draft before recording another set.");
    const before = await api.getWorkoutSessionDetail({ sessionId }, { signal });
    assertActive(signal);
    if (before.userId !== userId) throw new Error("This workout belongs to another account.");
    if (before.status !== "IN_PROGRESS") throw new Error("This session is no longer in progress.");
    const saved = before.sets.find(
      (set) => set.exerciseId === request.exerciseId && set.setNumber === request.setNumber,
    );
    if (expectedVersion === 0n && saved)
      throw new Error("This set was already recorded. Reload the session.");
    if (expectedVersion > 0n && (!saved || saved.version !== expectedVersion))
      throw new Error("This set changed on the server. Reload it before editing.");
    if (expectedVersion > 0n && saved && (saved.formScore !== undefined || saved.reps.length > 0))
      throw new Error("AI-recorded sets cannot be replaced in the manual editor.");
    const draft: SetDraft = { request, expectedVersion, state: "uncertain" };
    await drafts.write(userId, draft, signal);
    assertActive(signal);
    return this.attempt(draft);
  }

  private async attempt(draft: SetDraft): Promise<SetResolution> {
    const { api, drafts, userId, signal } = this.options;
    assertActive(signal);
    if (draft.expectedVersion === undefined) throw new Error("The draft is missing a set version.");
    try {
      const log =
        draft.request.targetDurationSeconds > 0
          ? api.logTimedWorkoutSetVersioned
          : api.logWorkoutSetVersioned;
      if (!log) throw new ConnectError("Timed logging is not supported", Code.Unimplemented);
      await log({ set: draft.request, expectedVersion: draft.expectedVersion }, { signal });
    } catch (failure) {
      assertActive(signal);
      const error = ConnectError.from(failure);
      if (
        [
          Code.Unimplemented,
          Code.InvalidArgument,
          Code.PermissionDenied,
          Code.NotFound,
          Code.Unauthenticated,
          Code.FailedPrecondition,
        ].includes(error.code)
      ) {
        await drafts.markRejected(userId, draft, signal);
        if (error.code === Code.Unimplemented)
          throw new Error(
            "The server needs an update before this workout can be recorded safely. Your draft has been kept.",
          );
        throw error;
      }
    }
    // Read back even after an RPC failure; the server may already have committed it.
    return this.reconcile(draft);
  }
}
