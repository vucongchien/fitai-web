import { describe, expect, it } from "vitest";

import {
  mapBadgeItem,
  mapHomeGamification,
  mapLevelProgress,
  mapProfileStats,
  mapUserSocialSummary,
  safeBigIntToNumber,
} from "@/features/gamification/model/gamification.mapper";

describe("gamification.mapper", () => {
  describe("safeBigIntToNumber", () => {
    it("converts bigint to number accurately", () => {
      expect(safeBigIntToNumber(120n)).toBe(120);
      expect(safeBigIntToNumber(0n)).toBe(0);
      expect(safeBigIntToNumber(BigInt(4927))).toBe(4927);
    });

    it("handles undefined and null gracefully", () => {
      expect(safeBigIntToNumber(undefined)).toBe(0);
      expect(safeBigIntToNumber(null)).toBe(0);
    });
  });

  describe("mapHomeGamification", () => {
    it("maps streak and wallet responses with BigInt balance safely", () => {
      const mockStreak: any = {
        streakSummary: {
          currentStreak: 7,
          longestStreak: 14,
          isActiveToday: true,
          userId: "usr-1",
        },
      };
      const mockWallet: any = {
        balance: 120n,
        userId: "usr-1",
      };

      const result = mapHomeGamification(mockStreak, mockWallet);
      expect(result).toEqual({
        streakDays: 7,
        isActiveToday: true,
        coins: 120,
      });
      expect(typeof result.coins).toBe("number");
    });

    it("keeps missing streak and wallet distinct from real zeros", () => {
      const result = mapHomeGamification(null, null);
      expect(result).toEqual({
        streakDays: null,
        isActiveToday: false,
        coins: null,
      });
    });

    it("maps streak repair offer when user missed 1 or 2 days", () => {
      const mockStreak: any = {
        streakSummary: {
          currentStreak: 0,
          longestStreak: 15,
          lastActiveDate: "2026-12-03",
          isActiveToday: false,
          canRepair: true,
          missedDays: 2,
          repairableStreak: 15,
          repairCost: 60n,
          userId: "usr-1",
        },
      };
      const mockWallet: any = {
        balance: 95n,
        userId: "usr-1",
      };

      const result = mapHomeGamification(mockStreak, mockWallet);
      expect(result).toEqual({
        streakDays: 0,
        isActiveToday: false,
        coins: 95,
        streakRepair: {
          canRepair: true,
          missedDays: 2,
          repairableStreak: 15,
          repairCost: 60,
          lastActiveDate: "2026-12-03",
        },
      });
    });
  });

  describe("mapProfileStats", () => {
    it("maps 4 stats correctly with safe BigInt XP conversion", () => {
      const mockStreakSummary: any = { currentStreak: 7 };
      const mockXpSummary: any = { xp: 4927n, level: 12 };

      const stats = mapProfileStats({
        streakSummary: mockStreakSummary,
        xpSummary: mockXpSummary,
        totalWorkouts: 24,
        rank: 12,
      });

      expect(stats).toEqual({
        streakDays: 7,
        totalXp: 4927,
        completedWorkouts: 24,
        leaderboardRank: 12,
        levelProgress: {
          level: 12,
          totalXp: 4927,
          xpToNextLevel: null,
          progressPercent: null,
        },
      });
      expect(typeof stats.totalXp).toBe("number");
    });

    it("handles unranked and empty summaries", () => {
      const stats = mapProfileStats({
        streakSummary: null,
        xpSummary: null,
        totalWorkouts: 0,
        rank: null,
      });

      expect(stats).toEqual({
        streakDays: null,
        totalXp: null,
        completedWorkouts: 0,
        leaderboardRank: null,
        levelProgress: null,
      });
    });
  });

  describe("mapBadgeItem", () => {
    it("keeps unlock status without inferring progress from the badge code", () => {
      const badge: any = {
        badgeCode: "STREAK_7",
        name: "Chiến Binh 7 Ngày",
        description: "Hoàn thành 7 ngày liên tiếp",
        category: "STREAK",
        iconUrl: "",
        isUnlocked: true,
      };

      const result = mapBadgeItem(badge);
      expect(result.name).toBe("Chiến Binh 7 Ngày");
      expect(result.isUnlocked).toBe(true);
      expect(result).not.toHaveProperty("progressCurrent");
      expect(result).not.toHaveProperty("progressTarget");
    });
  });

  describe("mapUserSocialSummary", () => {
    it("maps social summary to UserFriendVM", () => {
      const summary: any = {
        userId: "usr-2",
        fullName: "Lani",
        avatarUrl: "https://example.com/avatar.jpg",
        isFollowing: true,
      };

      const friend = mapUserSocialSummary(summary);
      expect(friend).toEqual({
        userId: "usr-2",
        fullName: "Lani",
        avatarUrl: "https://example.com/avatar.jpg",
        isFollowing: true,
      });
    });
  });
  describe("mapLevelProgress", () => {
    it("maps level, remaining XP and clamps progress percentage", () => {
      const result = mapLevelProgress({
        xp: 1240n,
        level: 5,
        xpToNextLevel: 760n,
        levelProgressPercentage: 120,
      } as any);
      expect(result).toEqual({
        level: 5,
        totalXp: 1240,
        xpToNextLevel: 760,
        progressPercent: 100,
      });
    });

    it("returns null when level is missing or zero", () => {
      expect(mapLevelProgress(null)).toBeNull();
      expect(mapLevelProgress({ xp: 0n, level: 0 } as any)).toBeNull();
    });

    it("adds levelProgress to home gamification when XP summary is available", () => {
      const result = mapHomeGamification(null, null, {
        xp: 300n,
        level: 2,
        xpToNextLevel: 200n,
        levelProgressPercentage: 60,
      } as any);
      expect(result.levelProgress).toEqual({
        level: 2,
        totalXp: 300,
        xpToNextLevel: 200,
        progressPercent: 60,
      });
    });
  });
});
