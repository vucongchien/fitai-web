import { describe, expect, it } from "vitest";

import { toZonedDayKey } from "@/shared/calendar/day-key";
import { calculateConsecutiveStreakDays } from "@/shared/utils/streak";

const at = (iso: string) => ({ date: { seconds: Date.parse(iso) / 1000 } });

describe("calculateConsecutiveStreakDays", () => {
  it("counts Vietnam calendar days, so an early-morning session lands on its own day", () => {
    const now = new Date("2026-12-05T03:00:00Z");
    const sessions = [
      at("2026-12-04T23:15:00Z"), // 06:15 on Dec 5 in Vietnam
      at("2026-12-04T10:00:00Z"),
      at("2026-12-03T10:00:00Z"),
    ];

    expect(calculateConsecutiveStreakDays(sessions, now)).toBe(3);
  });

  it("keeps the streak alive until today ends", () => {
    const now = new Date("2026-12-05T03:00:00Z");
    expect(calculateConsecutiveStreakDays([at("2026-12-04T10:00:00Z")], now)).toBe(1);
    expect(calculateConsecutiveStreakDays([at("2026-12-03T10:00:00Z")], now)).toBe(0);
  });
});

describe("toZonedDayKey", () => {
  it("uses the Vietnam day across the UTC midnight", () => {
    expect(toZonedDayKey(new Date("2026-12-04T16:59:00Z"))).toBe("2026-12-04");
    expect(toZonedDayKey(new Date("2026-12-04T17:00:00Z"))).toBe("2026-12-05");
    expect(toZonedDayKey(new Date("invalid"))).toBeNull();
  });
});
