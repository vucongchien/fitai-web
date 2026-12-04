import { Code, ConnectError, createRouterTransport } from "@connectrpc/connect";
import { beforeEach, describe, expect, it, vi } from "vitest";

import {
  fetchAdminWorkoutCoinLedger,
  fetchAdminWorkoutCoinTransaction,
} from "@/features/admin/api/admin-workout-coins-service";
import { GamificationService } from "@/shared/api/gen/contracts/supporting/gamification/v1/service/gamification_service_pb";
import { createServerTransport } from "@/shared/api/server/transport";
import { getAuthenticatedSession } from "@/shared/auth/session";

vi.mock("@/shared/api/server/transport", () => ({ createServerTransport: vi.fn() }));
vi.mock("@/shared/auth/session", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/shared/auth/session")>()),
  getAuthenticatedSession: vi.fn(),
}));

const listTransactions = vi.fn();
const workoutCredit = {
  id: "credit-1",
  userId: "member-a",
  referenceId: "workout-1",
  amount: 20n,
  balanceAfter: 120n,
  reason: "EARN_WORKOUT",
};

describe("admin workout FitCoins", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    vi.mocked(getAuthenticatedSession).mockResolvedValue({
      accessToken: "admin-token",
      role: "admin",
    });
    vi.mocked(createServerTransport).mockReturnValue(
      createRouterTransport((router) => router.service(GamificationService, { listTransactions })),
    );
  });

  it("reads older pages and keeps only positive workout credits belonging to the selected member", async () => {
    listTransactions.mockReturnValueOnce({
      entries: [
        { ...workoutCredit, userId: "other-member" },
        { ...workoutCredit, reason: "ADMIN_ADJUST" },
        { ...workoutCredit, amount: -20n },
        { ...workoutCredit, referenceId: undefined },
      ],
      nextCursor: "older",
    });
    listTransactions.mockReturnValueOnce({ entries: [workoutCredit] });

    await expect(fetchAdminWorkoutCoinLedger("member-a", "")).resolves.toEqual({
      credits: [
        { transaction: { id: "credit-1", referenceId: "workout-1", amount: 20n }, cursor: "older" },
      ],
      nextCursor: undefined,
    });
    expect(listTransactions.mock.calls.map(([request]) => request)).toMatchObject([
      { userId: "member-a", limit: 50, cursor: "" },
      { userId: "member-a", limit: 50, cursor: "older" },
    ]);
  });

  it("returns a continuation when the first batch does not exhaust the ledger", async () => {
    for (const nextCursor of ["second", "third", "fourth", "fifth"]) {
      listTransactions.mockReturnValueOnce({ entries: [], nextCursor });
    }
    await expect(fetchAdminWorkoutCoinLedger("member-a", "")).resolves.toEqual({
      credits: [],
      nextCursor: "fifth",
    });
    expect(listTransactions).toHaveBeenCalledTimes(4);
  });

  it("resolves an exact transaction in its original page and rejects a matching transaction from another member", async () => {
    listTransactions.mockReturnValue({ entries: [workoutCredit] });
    await expect(
      fetchAdminWorkoutCoinTransaction("member-a", "credit-1", "older"),
    ).resolves.toMatchObject({
      id: "credit-1",
      referenceId: "workout-1",
      balanceAfter: 120n,
    });
    await expect(
      fetchAdminWorkoutCoinTransaction("other-member", "credit-1", "older"),
    ).resolves.toBeNull();
    expect(listTransactions.mock.calls[0][0]).toMatchObject({
      userId: "member-a",
      cursor: "older",
    });
  });

  it("rejects unauthorized reads and preserves RPC errors separately from an empty ledger", async () => {
    vi.mocked(getAuthenticatedSession).mockResolvedValueOnce({
      accessToken: "member-token",
      role: "user",
    });
    await expect(fetchAdminWorkoutCoinLedger("member-a", "")).rejects.toMatchObject({
      code: Code.PermissionDenied,
    });
    expect(listTransactions).not.toHaveBeenCalled();
    listTransactions.mockRejectedValueOnce(new ConnectError("Unavailable", Code.Unavailable));
    await expect(fetchAdminWorkoutCoinLedger("member-a", "")).rejects.toMatchObject({
      code: Code.Unavailable,
    });
  });
});
