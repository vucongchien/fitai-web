import { afterEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  getAccessToken: vi.fn(),
  abortWorkoutSession: vi.fn(),
}));

vi.mock("server-only", () => ({}));
vi.mock("@/shared/auth/session", () => ({
  getAccessToken: mocks.getAccessToken,
}));
vi.mock("@/features/workout/server/workout-actions", () => ({
  abortWorkoutSession: mocks.abortWorkoutSession,
}));

import { cancelActiveSessionAction } from "@/features/roadmap/server/cancel-active-session-action";

afterEach(() => {
  vi.clearAllMocks();
});

describe("cancelActiveSessionAction", () => {
  it("aborts the session with the user_cancelled reason", async () => {
    mocks.getAccessToken.mockResolvedValue("token");
    mocks.abortWorkoutSession.mockResolvedValue({ abortedAt: Date.now() });

    const result = await cancelActiveSessionAction("session-1");

    expect(result).toEqual({ ok: true });
    expect(mocks.abortWorkoutSession).toHaveBeenCalledWith("session-1", "user_cancelled");
  });

  it("returns an error instead of throwing when the abort is rejected", async () => {
    mocks.getAccessToken.mockResolvedValue("token");
    mocks.abortWorkoutSession.mockRejectedValue(new Error("already completed"));

    const result = await cancelActiveSessionAction("session-1");

    expect(result.ok).toBe(false);
  });

  it("does not call abort without an access token", async () => {
    mocks.getAccessToken.mockResolvedValue(undefined);

    const result = await cancelActiveSessionAction("session-1");

    expect(result.ok).toBe(false);
    expect(mocks.abortWorkoutSession).not.toHaveBeenCalled();
  });
});
