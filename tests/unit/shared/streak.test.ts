import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { calculateConsecutiveStreakDays } from "@/shared/utils/streak";

function toLocalDateStr(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

describe("calculateConsecutiveStreakDays", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date(2026, 5, 15, 12, 0, 0));
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("returns 0 for empty or invalid session lists", () => {
    expect(calculateConsecutiveStreakDays([])).toBe(0);
    expect(calculateConsecutiveStreakDays([{ date: "not-a-date" }])).toBe(0);
    expect(calculateConsecutiveStreakDays([{}])).toBe(0);
  });

  it("counts consecutive days ending today using date strings", () => {
    const today = new Date(2026, 5, 15, 9, 0, 0);
    const yesterday = new Date(2026, 5, 14, 9, 0, 0);
    const twoDaysAgo = new Date(2026, 5, 13, 9, 0, 0);

    expect(
      calculateConsecutiveStreakDays([
        { date: toLocalDateStr(today) },
        { date: toLocalDateStr(yesterday) },
        { date: toLocalDateStr(twoDaysAgo) },
      ]),
    ).toBe(3);
  });

  it("counts consecutive days ending yesterday when user has not trained today", () => {
    const yesterday = new Date(2026, 5, 14, 18, 0, 0);
    const twoDaysAgo = new Date(2026, 5, 13, 18, 0, 0);

    expect(
      calculateConsecutiveStreakDays([
        { endedAt: { seconds: Math.floor(yesterday.getTime() / 1000) } },
        { startedAt: { seconds: Math.floor(twoDaysAgo.getTime() / 1000) } },
      ]),
    ).toBe(2);
  });

  it("returns 0 when the most recent session is older than yesterday", () => {
    const twoDaysAgo = new Date(2026, 5, 13, 10, 0, 0);
    expect(calculateConsecutiveStreakDays([{ date: toLocalDateStr(twoDaysAgo) }])).toBe(0);
  });

  it("deduplicates multiple sessions on the same day and stops at gaps", () => {
    const today = new Date(2026, 5, 15, 8, 0, 0);
    const todayEvening = new Date(2026, 5, 15, 20, 0, 0);
    const threeDaysAgo = new Date(2026, 5, 12, 8, 0, 0);

    expect(
      calculateConsecutiveStreakDays([
        { date: { seconds: Math.floor(today.getTime() / 1000) } },
        { endedAt: todayEvening.toISOString() },
        { startedAt: threeDaysAgo.toISOString() },
      ]),
    ).toBe(1);
  });
});
