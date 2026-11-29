import { afterEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  getAccessToken: vi.fn(),
  getActiveWorkoutSession: vi.fn(),
}));

vi.mock("server-only", () => ({}));
vi.mock("@/shared/auth/session", () => ({
  getAccessToken: mocks.getAccessToken,
}));
vi.mock("@/shared/api/server/transport", () => ({
  createServerTransport: vi.fn(() => ({})),
}));
vi.mock("@connectrpc/connect", () => ({
  createClient: () => ({ getActiveWorkoutSession: mocks.getActiveWorkoutSession }),
}));

import { getActiveWorkoutSession } from "@/features/workout/server/get-active-workout-session";

afterEach(() => {
  vi.clearAllMocks();
});

describe("getActiveWorkoutSession", () => {
  it("returns none when the backend reports no session", async () => {
    mocks.getAccessToken.mockResolvedValue("token");
    mocks.getActiveWorkoutSession.mockResolvedValue({});

    await expect(getActiveWorkoutSession()).resolves.toEqual({ status: "none" });
  });

  it("returns the active session ids", async () => {
    mocks.getAccessToken.mockResolvedValue("token");
    mocks.getActiveWorkoutSession.mockResolvedValue({
      session: { sessionId: "session-1", planId: "plan-1" },
    });

    await expect(getActiveWorkoutSession()).resolves.toEqual({
      status: "active",
      sessionId: "session-1",
      planId: "plan-1",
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
