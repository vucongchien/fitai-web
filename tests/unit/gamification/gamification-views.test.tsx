import { screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import type { BadgeItemVM } from "@/features/gamification/model/gamification.types";
import { ProfileBadgesView } from "@/features/gamification/ui/profile-badges-view";
import { ProfileFriendsCard } from "@/features/gamification/ui/profile-friends-card";
import { ProfileFriendsView } from "@/features/gamification/ui/profile-friends-view";
import { ProfileStatsGrid } from "@/features/gamification/ui/profile-stats-grid";

import { renderWithIntl } from "../../support/intl";

vi.mock("next/navigation", () => ({
  useRouter: () => ({
    push: vi.fn(),
    back: vi.fn(),
  }),
}));

describe("Gamification Views", () => {
  describe("ProfileFriendsCard", () => {
    it("renders friends title, add button, and tabs without count in title", () => {
      renderWithIntl(
        <ProfileFriendsCard followers={[]} following={[]} followerCount={0} followingCount={0} />,
      );

      expect(screen.getByText("Friends")).toBeDefined();
      expect(screen.getByText("ADD FRIENDS")).toBeDefined();
      expect(screen.getByText("FOLLOWING")).toBeDefined();
      expect(screen.getByText("FOLLOWERS")).toBeDefined();
      // When empty, the "View more" link is cleanly hidden
      expect(screen.queryByText("View all")).toBeNull();
      expect(screen.queryByText(/View \d+ more/)).toBeNull();
    });
  });

  describe("ProfileBadgesView", () => {
    const streak = {
      badgeCode: "STREAK_7",
      name: "7-Day Warrior",
      category: "STREAK",
      description: "Maintain a 7-day discipline streak",
      iconUrl: "",
      isUnlocked: false,
    } satisfies BadgeItemVM;
    const workout = {
      badgeCode: "FIRST_WORKOUT",
      name: "First Workout",
      category: "WORKOUT",
      description: "Complete your very first gym workout",
      iconUrl: "",
      isUnlocked: true,
    } satisfies BadgeItemVM;
    const streakFirst = [streak, workout];
    const workoutFirst = [workout, streak];

    it("renders page header and empty status without unnecessary done button", () => {
      renderWithIntl(<ProfileBadgesView badges={[]} totalUnlocked={0} totalAvailable={0} />);

      expect(screen.getByText("All Achievements")).toBeDefined();
      expect(screen.queryByText("DONE")).toBeNull();
      expect(screen.getByText("No achievements yet")).toBeDefined();
    });

    it("exposes real unlock states and progress values", () => {
      expect.hasAssertions();
      renderWithIntl(
        <ProfileBadgesView badges={streakFirst} totalUnlocked={1} totalAvailable={2} />,
      );
      expect(screen.getByText("1 of 2 unlocked")).toBeDefined();
      expect(screen.getByRole("heading", { name: "7-Day Warrior (Locked)" })).toBeDefined();
      expect(screen.getByRole("heading", { name: "First Workout (Unlocked)" })).toBeDefined();
      expect(screen.getAllByRole("progressbar")).toHaveLength(1);
      expect(screen.getByRole("progressbar", { name: "Achievements" })).toMatchObject({
        value: 1,
        max: 2,
      });
    });

    it("keeps the same badge artwork when achievements are reordered", () => {
      expect.hasAssertions();
      const { rerender } = renderWithIntl(
        <ProfileBadgesView badges={streakFirst} totalUnlocked={1} totalAvailable={2} />,
      );
      expect(screen.queryByText(/^LEVEL \d+$/u)).toBeNull();

      rerender(<ProfileBadgesView badges={workoutFirst} totalUnlocked={1} totalAvailable={2} />);
      const [first, second] = screen.getAllByRole("listitem");
      expect(first.querySelector('[data-family="workout"]')).not.toBeNull();
      expect(second.querySelector('[data-family="streak"]')).not.toBeNull();
    });
  });

  describe("ProfileFriendsView", () => {
    it("renders friends search and clean tabs without unnecessary done button", () => {
      renderWithIntl(
        <ProfileFriendsView followers={[]} following={[]} followerCount={0} followingCount={0} />,
      );

      expect(screen.getByText("Friends")).toBeDefined();
      expect(screen.queryByText("DONE")).toBeNull();
      expect(screen.getByText("FOLLOWING")).toBeDefined();
      expect(screen.getByText("FOLLOWERS")).toBeDefined();
      expect(screen.getByPlaceholderText("Search friends by name...")).toBeDefined();
    });
  });

  describe("ProfileStatsGrid", () => {
    it("renders uniform stat cards without colliding with global .text-action min-height", () => {
      const { container } = renderWithIntl(
        <ProfileStatsGrid
          stats={{
            streakDays: 0,
            totalXp: 0,
            completedWorkouts: 0,
            leaderboardRank: 15,
            levelProgress: null,
          }}
        />,
      );

      expect(screen.getByText("#15")).toBeDefined();
      expect(screen.getByRole("link", { name: "View League rank: #15" })).toBeDefined();
      expect(container.querySelector(".text-action")).toBeNull();
      expect(container.querySelector(".auto-rows-fr")).not.toBeNull();
    });

    it("falls back to -- when leaderboardRank is null", () => {
      renderWithIntl(
        <ProfileStatsGrid
          stats={{
            streakDays: 3,
            totalXp: 120,
            completedWorkouts: 2,
            leaderboardRank: null,
            levelProgress: null,
          }}
        />,
      );

      expect(screen.getByText("--")).toBeDefined();
    });

    it("distinguishes unknown stats from zero and shows a lower bound for a full history page", () => {
      renderWithIntl(
        <ProfileStatsGrid
          stats={{
            streakDays: 0,
            totalXp: null,
            completedWorkouts: 100,
            leaderboardRank: 9,
            levelProgress: null,
          }}
        />,
      );
      expect(screen.getByText("100+")).toBeDefined();
      expect(screen.getByText("0")).toBeDefined();
      expect(screen.getByText("--")).toBeDefined();
    });

    it("replaces the Total XP card with level, XP and progress", () => {
      renderWithIntl(
        <ProfileStatsGrid
          stats={{
            streakDays: 3,
            totalXp: 1240,
            completedWorkouts: 2,
            leaderboardRank: null,
            levelProgress: {
              level: 5,
              totalXp: 1240,
              xpToNextLevel: 760,
              progressPercent: 62.5,
            },
          }}
        />,
      );

      expect(screen.getByText("Level 5")).toBeDefined();
      expect(screen.getByText("1,240/2,000 XP")).toBeDefined();
      expect(screen.queryByText("Total XP")).toBeNull();
      expect(screen.getByRole("progressbar", { name: "760 XP to Level 6" })).toBeDefined();
    });
  });
});
