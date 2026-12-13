export interface StreakRepairOfferVM {
  canRepair: boolean;
  missedDays: number;
  repairableStreak: number;
  repairCost: number;
  lastActiveDate: string;
}

/** Level from GamificationService; progress fields are null when only the level is known. */
export interface LevelProgressVM {
  level: number;
  totalXp: number;
  /** XP still needed to reach the next level. */
  xpToNextLevel: number | null;
  /** 0–100 progress inside the current level. */
  progressPercent: number | null;
}

export interface HomeGamificationVM {
  streakDays: number;
  isActiveToday: boolean;
  coins: number;
  levelProgress?: LevelProgressVM;
  streakRepair?: StreakRepairOfferVM;
}

export interface ProfileStatsVM {
  streakDays: number;
  totalXp: number;
  completedWorkouts: number;
  leaderboardRank: number | null;
  levelProgress: LevelProgressVM | null;
}

export interface BadgeItemVM {
  badgeCode: string;
  name: string;
  description: string;
  category: string;
  iconUrl: string;
  isUnlocked: boolean;
  unlockedAt?: string;
  progressCurrent: number;
  progressTarget: number;
}

export interface UserFriendVM {
  userId: string;
  fullName: string;
  avatarUrl: string;
  isFollowing: boolean;
  level: number;
  xp?: number;
}

export interface ProfileGamificationOverviewVM {
  stats: ProfileStatsVM;
  badges: BadgeItemVM[];
  totalUnlockedBadges: number;
  totalAvailableBadges: number;
  followers: UserFriendVM[];
  following: UserFriendVM[];
  followerCount: number;
  followingCount: number;
}
