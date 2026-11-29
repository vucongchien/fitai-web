import { afterEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  getAccessToken: vi.fn(),
  getActiveWorkoutSession: vi.fn(),
}));

vi.mock("server-only", () => ({}));
vi.mock("@/shared/auth/session", () => ({
  getAccessToken: mocks.getAccessToken,
  getAuthenticatedUserId: vi.fn(),
}));
vi.mock("@/shared/api/server/transport", () => ({
  createServerTransport: vi.fn(() => ({})),
}));
vi.mock("@connectrpc/connect", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@connectrpc/connect")>()),
  createClient: () => ({
    getActiveWorkoutSession: mocks.getActiveWorkoutSession,
    abortWorkoutSession: vi.fn(),
  }),
}));

import { getActiveWorkoutSession } from "@/features/workout/server/workout-actions";

afterEach(() => {
  vi.clearAllMocks();
});

describe("getActiveWorkoutSession", () => {
  it("returns none when the backend reports no session", async () => {
    mocks.getAccessToken.mockResolvedValue("token");
    mocks.getActiveWorkoutSession.mockResolvedValue({});

    await expect(getActiveWorkoutSession()).resolves.toEqual({ status: "none" });
  });

  it("returns the active session with its start time", async () => {
    mocks.getAccessToken.mockResolvedValue("token");
    mocks.getActiveWorkoutSession.mockResolvedValue({
      session: {
        sessionId: "session-1",
        planId: "plan-1",
        startedAt: { seconds: BigInt(1_700_000_000), nanos: 0 },
      },
    });

    const result = await getActiveWorkoutSession();

    expect(result).toEqual({
      status: "active",
      sessionId: "session-1",
      planId: "plan-1",
      startedAt: new Date(1_700_000_000 * 1000),
    });
  });

  it("returns an error state instead of throwing when the RPC fails", async () => {
    mocks.getAccessToken.mockResolvedValue("token");
    mocks.getActiveWorkoutSession.mockRejectedValue(new Error("gateway down"));

    const result = await getActiveWorkoutSession();

    expect(result.status).toBe("error");
  });

  it("does not call the RPC without an access token", async () => {
    mocks.getAccessToken.mockResolvedValue(undefined);

    const result = await getActiveWorkoutSession();

    expect(result.status).toBe("error");
    expect(mocks.getActiveWorkoutSession).not.toHaveBeenCalled();
  });
});
