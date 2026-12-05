import { timestampFromDate } from "@bufbuild/protobuf/wkt";
import { Code, ConnectError, createRouterTransport } from "@connectrpc/connect";
import { beforeEach, describe, expect, it, vi } from "vitest";

import {
  fetchAdminTrainingStats,
  fetchAdminUserPersonalRecords,
  fetchAdminUserWorkoutHistory,
} from "@/features/admin/api/admin-user-training-service";
import { AdminWorkoutExecutionService } from "@/shared/api/gen/contracts/core/workout_execution/v1/service/workout_execution_service_pb";
import { ExerciseService } from "@/shared/api/gen/contracts/supporting/exercise/v1/service/exercise_service_pb";
import { createServerTransport } from "@/shared/api/server/transport";
import { getAuthenticatedSession } from "@/shared/auth/session";

vi.mock("@/shared/api/server/transport", () => ({ createServerTransport: vi.fn() }));
vi.mock("@/shared/auth/session", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/shared/auth/session")>()),
  getAuthenticatedSession: vi.fn(),
}));

const history = vi.fn();
const records = vi.fn();
const batchGetExercises = vi.fn();
const trainingStats = vi.fn();

beforeEach(() => {
  vi.resetAllMocks();
  vi.mocked(getAuthenticatedSession).mockResolvedValue({
    accessToken: "admin-token",
    role: "admin",
  });
  vi.mocked(createServerTransport).mockReturnValue(
    createRouterTransport((router) => {
      router.service(AdminWorkoutExecutionService, {
        adminGetWorkoutHistory: history,
        adminGetPersonalRecords: records,
        adminGetTrainingStats: trainingStats,
      });
      router.service(ExerciseService, { batchGetExercises });
    }),
  );
});

describe("admin training statistics reads", () => {
  it("validates the admin and range before reading statistics", async () => {
    vi.mocked(getAuthenticatedSession).mockResolvedValueOnce({
      accessToken: "member",
      role: "User",
    });
    await expect(fetchAdminTrainingStats(7)).rejects.toMatchObject({ code: Code.PermissionDenied });
    await expect(fetchAdminTrainingStats(14)).rejects.toMatchObject({ code: Code.InvalidArgument });
    expect(trainingStats).not.toHaveBeenCalled();
  });

  it("reads all exercise names in one call and leaves unknown IDs out", async () => {
    trainingStats.mockReturnValue({
      topExercises: [
        { exerciseId: "squat", workoutCount: 4n },
        { exerciseId: "unknown", workoutCount: 2n },
      ],
    });
    batchGetExercises.mockReturnValue({ exercises: [{ id: "squat", name: "Squat" }] });

    const result = await fetchAdminTrainingStats(30);
    expect(trainingStats.mock.calls[0][0]).toMatchObject({ rangeDays: 30 });
    expect(batchGetExercises).toHaveBeenCalledTimes(1);
    expect(batchGetExercises.mock.calls[0][0]).toMatchObject({ ids: ["squat", "unknown"] });
    expect(result.stats.topExercises.map(({ workoutCount }) => workoutCount)).toEqual([4n, 2n]);
    expect(result.exerciseNames).toEqual(new Map([["squat", "Squat"]]));
  });

  it("keeps the counts and reports missing names when the name lookup fails", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    trainingStats.mockReturnValue({ topExercises: [{ exerciseId: "squat", workoutCount: 4n }] });
    batchGetExercises.mockRejectedValue(
      new ConnectError("Too many requests", Code.ResourceExhausted),
    );

    const result = await fetchAdminTrainingStats(7);
    expect(result.stats.topExercises).toHaveLength(1);
    expect(result.exerciseNames).toBeNull();
  });

  it("surfaces backend failure instead of substituting zeros", async () => {
    trainingStats.mockRejectedValue(new ConnectError("Database unavailable", Code.Unavailable));
    await expect(fetchAdminTrainingStats(7)).rejects.toMatchObject({ code: Code.Unavailable });
    expect(batchGetExercises).not.toHaveBeenCalled();
  });
});

describe("admin user training reads", () => {
  it("rejects missing sessions and non-admin sessions before creating the transport", async () => {
    vi.mocked(getAuthenticatedSession).mockResolvedValueOnce({ role: "admin" });
    await expect(fetchAdminUserWorkoutHistory("member-a", 0)).rejects.toMatchObject({
      code: Code.Unauthenticated,
    });

    vi.mocked(getAuthenticatedSession).mockResolvedValueOnce({
      accessToken: "member",
      role: "user",
    });
    await expect(fetchAdminUserPersonalRecords("member-a")).rejects.toMatchObject({
      code: Code.PermissionDenied,
    });
    expect(createServerTransport).not.toHaveBeenCalled();
  });

  it("uses the admin token and target ID, and stops pagination after a short page", async () => {
    history.mockReturnValueOnce({
      sessions: Array.from({ length: 20 }, (_, index) => ({ sessionId: `workout-${index}` })),
    });
    history.mockReturnValueOnce({ sessions: [{ sessionId: "workout-20", averageFormScore: 0 }] });

    const first = await fetchAdminUserWorkoutHistory("member-a", 0);
    const last = await fetchAdminUserWorkoutHistory("member-a", 20);
    expect(createServerTransport).toHaveBeenCalledWith("admin-token");
    expect(history.mock.calls.map(([request]) => request)).toMatchObject([
      { userId: "member-a", limit: 20, offset: 0 },
      { userId: "member-a", limit: 20, offset: 20 },
    ]);
    expect(first.nextOffset).toBe(20);
    expect(first.sessions[0].averageFormScore).toBeUndefined();
    expect(last.nextOffset).toBeUndefined();
    expect(last.sessions[0].averageFormScore).toBe(0);
  });

  it("looks up exercise names, sorts dated records first, and keeps unknown names as IDs", async () => {
    const older = timestampFromDate(new Date("2026-01-01T00:00:00Z"));
    const newer = timestampFromDate(new Date("2026-02-01T00:00:00Z"));
    records.mockReturnValue({
      records: [
        { exerciseId: "unknown" },
        { exerciseId: "press", achievedAt: older },
        { exerciseId: "squat", achievedAt: newer },
      ],
    });
    batchGetExercises.mockReturnValue({
      exercises: [
        { id: "press", name: "Bench Press" },
        { id: "squat", name: "Squat" },
      ],
    });

    const result = await fetchAdminUserPersonalRecords("member-b");
    expect(records.mock.calls[0][0]).toMatchObject({ userId: "member-b", exerciseIds: [] });
    expect(result.map((row) => row.exerciseName)).toEqual(["Squat", "Bench Press", "unknown"]);
    expect(result[2].achievedAt).toBeNull();
  });

  it("fails personal records instead of showing IDs when the name lookup fails", async () => {
    records.mockReturnValue({ records: [{ exerciseId: "squat" }] });
    batchGetExercises.mockRejectedValue(new ConnectError("Service unavailable", Code.Unavailable));
    await expect(fetchAdminUserPersonalRecords("member-a")).rejects.toMatchObject({
      code: Code.Unavailable,
    });
  });

  it("splits more than 100 exercise IDs into batches", async () => {
    records.mockReturnValue({
      records: Array.from({ length: 101 }, (_, index) => ({ exerciseId: `exercise-${index}` })),
    });
    batchGetExercises.mockReturnValue({ exercises: [] });

    await fetchAdminUserPersonalRecords("member-a");
    expect(batchGetExercises.mock.calls.map(([request]) => request.ids.length)).toEqual([100, 1]);
  });

  it("propagates RPC failures instead of making them look like empty history", async () => {
    history.mockRejectedValue(new ConnectError("Service unavailable", Code.Unavailable));
    await expect(fetchAdminUserWorkoutHistory("member-a", 0)).rejects.toMatchObject({
      code: Code.Unavailable,
    });
  });
});
