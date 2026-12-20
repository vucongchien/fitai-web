import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, screen, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import type { WorkoutCompletionRewards as Rewards } from "@/features/gamification/server/get-workout-completion-rewards";
import { getWorkoutCompletionRewards } from "@/features/gamification/server/get-workout-completion-rewards";
import { WorkoutCompletionRewards } from "@/features/workout/ui/live/workout-completion-rewards";
import { badgeAnnouncements } from "@/shared/push/badge-announcements";

import { renderWithIntl } from "../support/intl";

vi.mock("@/features/gamification/server/get-workout-completion-rewards", () => ({
  getWorkoutCompletionRewards: vi.fn(),
}));

function showRewards(overrides: Partial<Rewards>) {
  vi.mocked(getWorkoutCompletionRewards).mockResolvedValue({
    coins: 10,
    streakDays: 5,
    streakExtended: false,
    xp: 70,
    ...overrides,
  });
  const client = new QueryClient();
  return renderWithIntl(
    <QueryClientProvider client={client}>
      <WorkoutCompletionRewards sessionId="test-session" />
    </QueryClientProvider>,
  );
}

function badge(badgeCode: string, name: string) {
  return { badgeCode, category: "WORKOUT", description: "", iconUrl: "", isUnlocked: true, name };
}

const next = async () => fireEvent.click(await screen.findByRole("button", { name: "Continue" }));

describe("WorkoutCompletionRewards", () => {
  beforeEach(() => {
    localStorage.clear();
    badgeAnnouncements.reset();
  });

  it("walks through the level, every new badge and then the streak", async () => {
    showRewards({
      levelUp: 4,
      newBadges: [badge("FIRST_WORKOUT", "First Workout"), badge("PR_BREAKER", "Limit Breaker")],
      streakExtended: true,
    });

    await next();
    expect(screen.getByRole("heading", { name: "Level up!" })).toHaveFocus();
    expect(screen.getByText("Level 4")).toBeVisible();
    expect(screen.queryByRole("link", { name: "Back to Home" })).toBeNull();

    await next();
    expect(screen.getByRole("heading", { name: "New badges!" })).toHaveFocus();
    expect(screen.getByText("First Workout")).toBeVisible();
    expect(screen.getByText("Limit Breaker")).toBeVisible();

    await next();
    expect(screen.getByRole("heading", { name: "Streak extended!" })).toHaveFocus();
    expect(screen.getByRole("link", { name: "Back to Home" })).toBeVisible();
    expect(screen.queryByRole("button", { name: "Continue" })).toBeNull();
  });

  it("does not repeat the level and badges when the workout is opened again", async () => {
    const rewards = { levelUp: 4, newBadges: [badge("FIRST_WORKOUT", "First Workout")] };
    const first = showRewards(rewards);
    await next();
    first.unmount();

    showRewards(rewards);
    expect((await screen.findAllByText("+70")).length).toBeGreaterThan(0);
    expect(screen.getByRole("link", { name: "Back to Home" })).toBeVisible();
    expect(screen.queryByRole("button", { name: "Continue" })).toBeNull();
  });

  it("still reaches the streak when it syncs after the level screen opened", async () => {
    const early = { coins: 10, levelUp: 4, streakDays: 5, xp: 70 };
    vi.mocked(getWorkoutCompletionRewards).mockResolvedValueOnce({
      ...early,
      streakExtended: null,
    });
    showRewards({ ...early, streakExtended: true });

    await next();
    expect(screen.getByRole("link", { name: "Back to Home" })).toBeVisible();

    fireEvent.click(await screen.findByRole("button", { name: "Continue" }, { timeout: 4_000 }));
    expect(screen.getByRole("heading", { name: "Streak extended!" })).toHaveFocus();
  });

  it("claims a badge so a later push does not announce it again", async () => {
    showRewards({ newBadges: [badge("FIRST_WORKOUT", "First Workout")] });
    await next();

    expect(badgeAnnouncements.claim("FIRST_WORKOUT", "push")).toBe(false);
    expect(badgeAnnouncements.claim("PR_BREAKER", "push")).toBe(true);
  });

  it("skips a badge that a push already announced", async () => {
    badgeAnnouncements.claim("FIRST_WORKOUT", "push");
    showRewards({ newBadges: [badge("FIRST_WORKOUT", "First Workout")] });

    expect((await screen.findAllByText("+70")).length).toBeGreaterThan(0);
    expect(screen.queryByRole("button", { name: "Continue" })).toBeNull();
  });

  it("shows XP and coins together with the confirmed destinations", async () => {
    const { container } = showRewards({
      walletBalance: 135,
      xpProgress: { level: 5, percent: 64 },
    });

    const destinations = within(screen.getByRole("group", { name: "Reward destinations" }));
    expect(await destinations.findByText("Level 5")).toBeInTheDocument();
    expect(destinations.getByRole("progressbar")).toHaveAttribute("value", "64");
    expect(destinations.getByText("FitCoin Wallet").closest("header")).not.toBeNull();
    expect(container.querySelectorAll("[data-transfer]")).toHaveLength(2);
    expect(container.querySelector("[data-transfer] [data-reward-target]")).toBeNull();
    expect(screen.getByRole("link", { name: "Back to Home" })).toHaveAttribute("href", "/home");
    expect(screen.queryByRole("heading", { name: "Streak extended!" })).toBeNull();
  });

  it("opens a separate streak screen only after continuing", async () => {
    const { container } = showRewards({ streakExtended: true });
    expect(container.querySelector('img[src*="streak-sprites"]')).toBeNull();

    fireEvent.click(await screen.findByRole("button", { name: "Continue" }));
    const heading = screen.getByRole("heading", { name: "Streak extended!" });
    expect(heading).toHaveFocus();
    expect(screen.queryByText("FitCoins")).toBeNull();
    expect(container.querySelector("img")).toHaveAttribute(
      "src",
      expect.stringContaining("/streak-sprites.webp"),
    );

    fireEvent.click(screen.getByRole("button", { name: "Back to workout rewards" }));
    expect(screen.getByRole("heading", { name: "Workout rewards" })).toHaveFocus();
    expect(container.querySelector("[data-transfer]")).toBeNull();
  });

  it("keeps the already-earned message without playing a deposit at zero", async () => {
    const { container } = showRewards({ coins: 0, xp: 0, streakExtended: null });
    expect(await screen.findByText("Daily reward already earned")).toBeInTheDocument();
    expect(container.querySelector("[data-transfer]")).toBeNull();
    expect(screen.queryByRole("button", { name: "Continue" })).toBeNull();
  });

  it("starts loading the reward mascot immediately while rewards are still pending", () => {
    vi.mocked(getWorkoutCompletionRewards).mockReturnValue(new Promise(() => {}));
    const client = new QueryClient();
    const { container } = renderWithIntl(
      <QueryClientProvider client={client}>
        <WorkoutCompletionRewards sessionId="pending-session" />
      </QueryClientProvider>,
    );

    const mascot = container.querySelector('img[src$="/reward-sprites.webp"]');
    expect(mascot).not.toBeNull();
    expect(mascot).toHaveAttribute("decoding", "async");
    expect(mascot).toHaveAttribute("draggable", "false");
    expect(mascot?.closest('[aria-hidden="true"]')).toHaveClass(
      "pointer-events-none",
      "select-none",
    );
    expect(mascot).toHaveAttribute("fetchpriority", "high");
  });
});
