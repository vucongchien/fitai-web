import { afterEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  abortWorkoutSession: vi.fn(),
  getActiveWorkoutSession: vi.fn(),
}));

vi.mock("@/shared/auth/session", () => ({ getAccessToken: async () => "token" }));
vi.mock("@/features/workout/server/workout-actions", () => ({
  abortWorkoutSession: mocks.abortWorkoutSession,
}));
vi.mock("@/features/workout/server/get-active-workout-session", () => ({
  getActiveWorkoutSession: mocks.getActiveWorkoutSession,
}));

import { cancelActiveSessionAction } from "@/features/roadmap/server/cancel-active-session-action";

afterEach(() => {
  vi.clearAllMocks();
});

describe("cancelActiveSessionAction", () => {
  it.each([
    { after: { status: "none" }, label: "already ended", ok: true },
    { after: { sessionId: "other", status: "active" }, label: "was replaced", ok: true },
    { after: { sessionId: "session-1", status: "active" }, label: "is still open", ok: false },
    { after: { message: "down", status: "error" }, label: "cannot be checked", ok: false },
  ])("returns ok=$ok when the abort fails and the session $label", async ({ after, ok }) => {
    mocks.abortWorkoutSession.mockRejectedValue(new Error("session not in progress"));
    mocks.getActiveWorkoutSession.mockResolvedValue(after);

    const result = await cancelActiveSessionAction("session-1");

    expect(result.ok).toBe(ok);
  });

  it("does not look the session up again after a successful abort", async () => {
    mocks.abortWorkoutSession.mockResolvedValue({ abortedAt: 1 });

    await expect(cancelActiveSessionAction("session-1")).resolves.toEqual({ ok: true });
    expect(mocks.getActiveWorkoutSession).not.toHaveBeenCalled();
  });
});
