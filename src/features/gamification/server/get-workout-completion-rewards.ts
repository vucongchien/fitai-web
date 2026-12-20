"use server";

import { timestampDate } from "@bufbuild/protobuf/wkt";
import { createClient } from "@connectrpc/connect";

import type { BadgeItemVM } from "@/features/gamification/model/gamification.types";
import {
  badgesUnlockedInWorkout,
  levelReachedInWorkout,
  workoutWindow,
} from "@/features/gamification/model/workout-achievements";
import { WorkoutExecutionService } from "@/shared/api/gen/contracts/core/workout_execution/v1/service/workout_execution_service_pb";
import { GamificationService } from "@/shared/api/gen/contracts/supporting/gamification/v1/service/gamification_service_pb";
import { createServerTransport } from "@/shared/api/server/transport";
import { getAccessToken } from "@/shared/auth/session";

export type WorkoutCompletionRewards = {
  xp: number | null;
  coins: number | null;
  walletBalance?: number;
  xpProgress?: { level: number; percent: number };
  streakDays: number | null;
  streakExtended: boolean | null;
  levelUp?: number;
  newBadges?: BadgeItemVM[];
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

  const [session, xpHistory, ledger, streak, streakHistory, xpStatus, badges] =
    await Promise.allSettled([
      workouts.getWorkoutSessionDetail({ sessionId }, RPC_OPTIONS),
      rewards.getXpHistory({ page: 1, pageSize: HISTORY_LIMIT }, RPC_OPTIONS),
      rewards.listTransactions({ limit: HISTORY_LIMIT }, RPC_OPTIONS),
      rewards.getStreak({}, RPC_OPTIONS),
      rewards.getStreakHistory({ limitDays: 2 }, { timeoutMs: 1_500 }),
      rewards.getMyXp({}, { timeoutMs: 1_500 }),
      rewards.getMyBadges({}, { timeoutMs: 1_500 }),
    ]);

  if (
    session.status !== "fulfilled" ||
    session.value.status !== "COMPLETED" ||
    !session.value.endedAt
  ) {
    return null;
  }

  const endedAt = timestampDate(session.value.endedAt);
  const completedOn = endedAt.toISOString().slice(0, 10);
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
  const streakDays =
    streakSummary && streakSummary.lastActiveDate >= completedOn
      ? streakSummary.currentStreak
      : null;
  const streakActivity =
    streakHistory.status === "fulfilled"
      ? streakHistory.value.entries.find((entry) => entry.activityDate === completedOn)
      : undefined;
  const mayHaveExtendedStreak =
    coinEntry?.activityDate === completedOn &&
    streakDays !== null &&
    streakDays > 1 &&
    streakSummary?.lastActiveDate === completedOn;
  const workoutExtendedStreak = streakActivity
    ? streakActivity.activityType === "WORKOUT" &&
      streakActivity.createdAt !== undefined &&
      timestampDate(streakActivity.createdAt) >= endedAt
    : null;
  const xpSummary = xpStatus.status === "fulfilled" ? xpStatus.value.xpSummary : undefined;
  const progressIsCurrent =
    !xpEntry?.createdAt ||
    (xpSummary?.updatedAt &&
      timestampDate(xpSummary.updatedAt) >= timestampDate(xpEntry.createdAt));
  const during = workoutWindow(session.value.startedAt, session.value.endedAt);
  const levelUp =
    xpEntry && progressIsCurrent && xpHistory.status === "fulfilled"
      ? levelReachedInWorkout(xpSummary, xpHistory.value.entries, during)
      : undefined;
  const newBadges =
    badges.status === "fulfilled" ? badgesUnlockedInWorkout(badges.value.badges, during) : [];

  return {
    xp: xpEntry?.amount ?? (session.value.totalSets < MINIMUM_XP_SETS ? 0 : null),
    coins: coinEntry ? Number(coinEntry.amount) : dailyCoinAlreadyEarned ? 0 : null,
    ...(coinEntry && coinEntry.balanceAfter >= coinEntry.amount
      ? { walletBalance: Number(coinEntry.balanceAfter) }
      : {}),
    ...(xpSummary &&
    xpSummary.level > 0 &&
    Number.isFinite(xpSummary.levelProgressPercentage) &&
    progressIsCurrent
      ? {
          xpProgress: {
            level: xpSummary.level,
            percent: Math.max(0, Math.min(100, xpSummary.levelProgressPercentage)),
          },
        }
      : {}),
    ...(levelUp === undefined ? {} : { levelUp }),
    ...(newBadges.length > 0 ? { newBadges } : {}),
    streakDays,
    streakExtended: mayHaveExtendedStreak ? workoutExtendedStreak : false,
  };
}
