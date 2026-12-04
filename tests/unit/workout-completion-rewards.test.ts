import { create } from "@bufbuild/protobuf";
import { timestampFromDate } from "@bufbuild/protobuf/wkt";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { getWorkoutCompletionRewards } from "@/features/gamification/server/get-workout-completion-rewards";
import { GetWorkoutSessionDetailResponseSchema } from "@/shared/api/gen/contracts/core/workout_execution/v1/message/workout_execution_messages_pb";
import {
  GetMyXpResponseSchema,
  GetStreakResponseSchema,
  GetStreakHistoryResponseSchema,
  GetXpHistoryResponseSchema,
  ListTransactionsResponseSchema,
} from "@/shared/api/gen/contracts/supporting/gamification/v1/message/gamification_messages_pb";

const rpc = vi.hoisted(() => ({
  getMyXp: vi.fn(),
  getStreak: vi.fn(),
  getStreakHistory: vi.fn(),
  getWorkoutSessionDetail: vi.fn(),
  getXpHistory: vi.fn(),
  listTransactions: vi.fn(),
}));

vi.mock("@connectrpc/connect", () => ({ createClient: () => rpc }));
vi.mock("@/shared/api/server/transport", () => ({ createServerTransport: vi.fn() }));
vi.mock("@/shared/auth/session", () => ({ getAccessToken: async () => "token" }));

const sessionId = "my-workout";
const day = "2026-12-02";

function completedSession(totalSets = 4, status = "COMPLETED") {
  return create(GetWorkoutSessionDetailResponseSchema, {
    endedAt: timestampFromDate(new Date(`${day}T23:58:00Z`)),
    sessionId,
    status,
    totalSets,
  });
}

function streakActivity(activityType = "WORKOUT", time = "23:58:01") {
  return create(GetStreakHistoryResponseSchema, {
    entries: [
      {
        activityDate: day,
        activityType,
        createdAt: timestampFromDate(new Date(`${day}T${time}Z`)),
      },
    ],
  });
}

describe("getWorkoutCompletionRewards", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    vi.stubEnv("FITAI_RPC_URL", "http://backend:8080");
    rpc.getWorkoutSessionDetail.mockResolvedValue(completedSession());
    rpc.getMyXp.mockResolvedValue(create(GetMyXpResponseSchema));
    rpc.getStreak.mockResolvedValue(
      create(GetStreakResponseSchema, { streakSummary: { currentStreak: 5, lastActiveDate: day } }),
    );
    rpc.getStreakHistory.mockResolvedValue(streakActivity());
    rpc.getXpHistory.mockResolvedValue(create(GetXpHistoryResponseSchema));
    rpc.listTransactions.mockResolvedValue(create(ListTransactionsResponseSchema));
  });

  afterEach(() => vi.unstubAllEnvs());

  it("matches workout XP and FitCoins by session and ignores social rewards", async () => {
    rpc.getMyXp.mockResolvedValue(
      create(GetMyXpResponseSchema, {
        xpSummary: { level: 5, levelProgressPercentage: 64 },
      }),
    );
    rpc.getXpHistory.mockResolvedValue(
      create(GetXpHistoryResponseSchema, {
        entries: [
          { amount: 90, source: "WORKOUT", sessionId: "other-workout" },
          { amount: 70, source: "WORKOUT", sessionId },
        ],
      }),
    );
    rpc.listTransactions.mockResolvedValue(
      create(ListTransactionsResponseSchema, {
        entries: [
          { amount: 5n, reason: "EARN_SHARE", referenceId: sessionId, activityDate: day },
          {
            amount: 10n,
            balanceAfter: 135n,
            reason: "EARN_WORKOUT",
            referenceId: sessionId,
            activityDate: day,
          },
        ],
      }),
    );

    await expect(getWorkoutCompletionRewards(sessionId)).resolves.toEqual({
      xp: 70,
      coins: 10,
      streakDays: 5,
      streakExtended: true,
      walletBalance: 135,
      xpProgress: { level: 5, percent: 64 },
    });
  });

  it("reports zero FitCoins only when a different session already used the daily reward", async () => {
    rpc.listTransactions.mockResolvedValue(
      create(ListTransactionsResponseSchema, {
        entries: [
          {
            amount: 10n,
            reason: "EARN_WORKOUT",
            referenceId: "earlier-workout",
            activityDate: day,
          },
        ],
      }),
    );

    await expect(getWorkoutCompletionRewards(sessionId)).resolves.toEqual({
      xp: null,
      coins: 0,
      streakDays: 5,
      streakExtended: false,
    });
  });

  it("can show a short session's FitCoins without awarding workout XP", async () => {
    rpc.getWorkoutSessionDetail.mockResolvedValue(completedSession(2));
    rpc.listTransactions.mockResolvedValue(
      create(ListTransactionsResponseSchema, {
        entries: [
          { amount: 10n, reason: "EARN_WORKOUT", referenceId: sessionId, activityDate: day },
        ],
      }),
    );

    await expect(getWorkoutCompletionRewards(sessionId)).resolves.toEqual({
      xp: 0,
      coins: 10,
      streakDays: 5,
      streakExtended: true,
    });
  });

  it("keeps a delayed streak and unavailable ledger unconfirmed", async () => {
    rpc.getStreak.mockResolvedValue(
      create(GetStreakResponseSchema, {
        streakSummary: { currentStreak: 4, lastActiveDate: "2026-12-01" },
      }),
    );
    rpc.listTransactions.mockRejectedValue(new Error("Unavailable"));

    await expect(getWorkoutCompletionRewards(sessionId)).resolves.toEqual({
      xp: null,
      coins: null,
      streakDays: null,
      streakExtended: false,
    });
  });

  it.each([
    ["NUTRITION", "23:58:01"],
    ["WORKOUT", "23:50:00"],
  ])(
    "keeps the ordinary reward when a %s entry belongs to an earlier activity (%s)",
    async (type, time) => {
      rpc.listTransactions.mockResolvedValue(
        create(ListTransactionsResponseSchema, {
          entries: [
            { amount: 10n, reason: "EARN_WORKOUT", referenceId: sessionId, activityDate: day },
          ],
        }),
      );
      rpc.getStreakHistory.mockResolvedValue(streakActivity(type, time));

      await expect(getWorkoutCompletionRewards(sessionId)).resolves.toMatchObject({
        streakDays: 5,
        streakExtended: false,
      });
    },
  );

  it("keeps the celebration unconfirmed while streak history syncs", async () => {
    rpc.listTransactions.mockResolvedValue(
      create(ListTransactionsResponseSchema, {
        entries: [
          { amount: 10n, reason: "EARN_WORKOUT", referenceId: sessionId, activityDate: day },
        ],
      }),
    );
    rpc.getStreakHistory.mockResolvedValue(create(GetStreakHistoryResponseSchema));

    await expect(getWorkoutCompletionRewards(sessionId)).resolves.toMatchObject({
      streakDays: 5,
      streakExtended: null,
    });
  });

  it("does not show rewards for a session that did not complete", async () => {
    rpc.getWorkoutSessionDetail.mockResolvedValue(completedSession(4, "ABORTED"));

    await expect(getWorkoutCompletionRewards(sessionId)).resolves.toBeNull();
  });
});
