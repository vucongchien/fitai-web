"use server";

import { timestampDate } from "@bufbuild/protobuf/wkt";
import { createClient } from "@connectrpc/connect";

import { WorkoutExecutionService } from "@/shared/api/gen/contracts/core/workout_execution/v1/service/workout_execution_service_pb";
import { GamificationService } from "@/shared/api/gen/contracts/supporting/gamification/v1/service/gamification_service_pb";
import { createServerTransport } from "@/shared/api/server/transport";
import { getAccessToken } from "@/shared/auth/session";

export type WorkoutCompletionRewards = {
  xp: number | null;
  coins: number | null;
  streakDays: number | null;
};

const RPC_OPTIONS = { timeoutMs: 3_000 };
// The workout XP calculator's minimum; qualifying sessions use the real XP entry.
const MINIMUM_XP_SETS = 3;
const HISTORY_LIMIT = 100;

export async function getWorkoutCompletionRewards(
  sessionId: string,
): Promise<WorkoutCompletionRewards | null> {
  const accessToken = await getAccessToken();
  if (!accessToken || !sessionId || sessionId.startsWith("ai-12-") || !process.env.FITAI_RPC_URL) {
    return null;
  }

  const transport = createServerTransport(accessToken);
  const workouts = createClient(WorkoutExecutionService, transport);
  const rewards = createClient(GamificationService, transport);

  const [session, xpHistory, ledger, streak] = await Promise.allSettled([
    workouts.getWorkoutSessionDetail({ sessionId }, RPC_OPTIONS),
    rewards.getXpHistory({ page: 1, pageSize: HISTORY_LIMIT }, RPC_OPTIONS),
    rewards.listTransactions({ limit: HISTORY_LIMIT }, RPC_OPTIONS),
    rewards.getStreak({}, RPC_OPTIONS),
  ]);

  if (
    session.status !== "fulfilled" ||
    session.value.status !== "COMPLETED" ||
    !session.value.endedAt
  ) {
    return null;
  }

  const completedOn = timestampDate(session.value.endedAt).toISOString().slice(0, 10);
  const xpEntry =
    xpHistory.status === "fulfilled"
      ? xpHistory.value.entries.find(
          (entry) => entry.sessionId === sessionId && entry.source === "WORKOUT",
        )
      : undefined;
  const coinEntries =
    ledger.status === "fulfilled"
      ? ledger.value.entries.filter((entry) => entry.reason === "EARN_WORKOUT" && entry.amount > 0n)
      : [];
  const coinEntry = coinEntries.find((entry) => entry.referenceId === sessionId);
  const dailyCoinAlreadyEarned = coinEntries.some(
    (entry) =>
      entry.activityDate === completedOn && entry.referenceId && entry.referenceId !== sessionId,
  );
  const streakSummary = streak.status === "fulfilled" ? streak.value.streakSummary : undefined;

  return {
    xp: xpEntry?.amount ?? (session.value.totalSets < MINIMUM_XP_SETS ? 0 : null),
    coins: coinEntry ? Number(coinEntry.amount) : dailyCoinAlreadyEarned ? 0 : null,
    streakDays:
      streakSummary && streakSummary.lastActiveDate >= completedOn
        ? streakSummary.currentStreak
        : null,
  };
}
