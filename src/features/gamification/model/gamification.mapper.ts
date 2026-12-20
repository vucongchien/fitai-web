import type {
  BadgeItem,
  GetStreakResponse,
  GetWalletResponse,
  StreakSummary,
  UserXpSummary,
} from "@/shared/api/gen/contracts/supporting/gamification/v1/message/gamification_messages_pb";
import type { UserSocialSummary } from "@/shared/api/gen/contracts/supporting/social/v1/message/social_messages_pb";

import type {
  BadgeItemVM,
  HomeGamificationVM,
  LevelProgressVM,
  ProfileStatsVM,
  UserFriendVM,
} from "./gamification.types";

/** Only hosted icons; "" falls back to the built-in badge art. */
export function hostedIconUrl(url?: string): string {
  return url && /^https?:\/\//u.test(url) ? url : "";
}

export function safeBigIntToNumber(value?: bigint | number | null): number {
  if (value === undefined || value === null) {
    return 0;
  }
  return Number(value);
}

export function protoTimestampToISO(ts?: { seconds?: bigint | number }): string | undefined {
  if (!ts?.seconds) {
    return undefined;
  }
  return new Date(Number(ts.seconds) * 1000).toISOString();
}

export function mapLevelProgress(
  xpSummary?:
    | (Pick<UserXpSummary, "xp" | "level"> &
        Partial<Pick<UserXpSummary, "xpToNextLevel" | "levelProgressPercentage">>)
    | null,
): LevelProgressVM | null {
  if (!xpSummary || !Number.isFinite(xpSummary.level) || xpSummary.level <= 0) {
    return null;
  }
  const percent = xpSummary.levelProgressPercentage;
  const hasProgress = xpSummary.xpToNextLevel !== undefined && Number.isFinite(percent);
  return {
    level: xpSummary.level,
    totalXp: safeBigIntToNumber(xpSummary.xp),
    xpToNextLevel: hasProgress ? safeBigIntToNumber(xpSummary.xpToNextLevel) : null,
    progressPercent: hasProgress ? Math.max(0, Math.min(100, percent as number)) : null,
  };
}

export function mapHomeGamification(
  streakRes?: GetStreakResponse | null,
  walletRes?: GetWalletResponse | null,
  xpSummary?: UserXpSummary | null,
): HomeGamificationVM {
  const summary = streakRes?.streakSummary;
  const levelProgress = mapLevelProgress(xpSummary);
  const base: HomeGamificationVM = {
    streakDays: summary?.currentStreak ?? null,
    isActiveToday: summary?.isActiveToday ?? false,
    coins: walletRes?.balance == null ? null : safeBigIntToNumber(walletRes.balance),
    ...(levelProgress ? { levelProgress } : {}),
  };

  if (
    !summary?.canRepair ||
    base.coins === null ||
    summary.repairCost == null ||
    summary.repairableStreak == null ||
    summary.missedDays == null
  ) {
    return base;
  }

  return {
    ...base,
    streakRepair: {
      canRepair: true,
      missedDays: summary.missedDays,
      repairableStreak: summary.repairableStreak,
      repairCost: safeBigIntToNumber(summary.repairCost),
      lastActiveDate: summary.lastActiveDate ?? "",
    },
  };
}

export function mapBadgeItem(item: BadgeItem): BadgeItemVM {
  return {
    badgeCode: item.badgeCode || "BADGE",
    name: item.name || "Achievement",
    description: item.description || "",
    category: item.category || "GENERAL",
    iconUrl: hostedIconUrl(item.iconUrl),
    isUnlocked: item.isUnlocked,
    unlockedAt: protoTimestampToISO(item.unlockedAt),
  };
}

export function mapUserSocialSummary(item: UserSocialSummary): UserFriendVM {
  return {
    userId: item.userId || "",
    fullName: item.fullName || "Athlete",
    avatarUrl: item.avatarUrl || "",
    isFollowing: item.isFollowing ?? false,
  };
}

export function mapProfileStats(options: {
  streakSummary?: StreakSummary | null;
  xpSummary?: Parameters<typeof mapLevelProgress>[0];
  totalWorkouts: number | null;
  rank?: number | null;
}): ProfileStatsVM {
  return {
    streakDays: options.streakSummary?.currentStreak ?? null,
    totalXp: options.xpSummary ? safeBigIntToNumber(options.xpSummary.xp) : null,
    completedWorkouts: options.totalWorkouts,
    leaderboardRank: options.rank ?? null,
    levelProgress: mapLevelProgress(options.xpSummary),
  };
}
