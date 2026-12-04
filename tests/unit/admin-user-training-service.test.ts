import { timestampFromDate } from "@bufbuild/protobuf/wkt";
import { Code, ConnectError, createRouterTransport } from "@connectrpc/connect";
import { beforeEach, describe, expect, it, vi } from "vitest";

import {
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
const exercise = vi.fn();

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
      });
      router.service(ExerciseService, { getExercise: exercise });
    }),
  );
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
    exercise.mockImplementation(({ id }) => {
      if (id === "unknown") {
        throw new ConnectError("Exercise removed", Code.NotFound);
      }
      return { exercise: { id, name: id === "press" ? "Bench Press" : "Squat" } };
    });

    const result = await fetchAdminUserPersonalRecords("member-b");
    expect(records.mock.calls[0][0]).toMatchObject({ userId: "member-b", exerciseIds: [] });
    expect(result.map((row) => row.exerciseName)).toEqual(["Squat", "Bench Press", "unknown"]);
    expect(result[2].achievedAt).toBeNull();
  });

  it("propagates RPC failures instead of making them look like empty history", async () => {
    history.mockRejectedValue(new ConnectError("Service unavailable", Code.Unavailable));
    await expect(fetchAdminUserWorkoutHistory("member-a", 0)).rejects.toMatchObject({
      code: Code.Unavailable,
    });
  });
});
