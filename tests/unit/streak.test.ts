import { describe, expect, it } from "vitest";

import { toZonedDayKey } from "@/shared/calendar/day-key";
import { calculateConsecutiveStreakDays } from "@/shared/utils/streak";

const VN = "Asia/Ho_Chi_Minh";

const at = (iso: string) => ({ date: { seconds: Date.parse(iso) / 1000 } });

describe("calculateConsecutiveStreakDays", () => {
  it("counts Vietnam calendar days, so an early-morning session lands on its own day", () => {
    const now = new Date("2026-12-05T03:00:00Z");
    const sessions = [
      at("2026-12-04T23:15:00Z"), // 06:15 on Dec 5 in Vietnam
      at("2026-12-04T10:00:00Z"),
      at("2026-12-03T10:00:00Z"),
    ];

    expect(calculateConsecutiveStreakDays(sessions, VN, now)).toBe(3);
  });

  it("counts days in the user's own zone", () => {
    // 01:00 UTC on Dec 5: Dec 4 evening in New York, Dec 5 morning in Vietnam.
    const now = new Date("2026-12-05T01:00:00Z");
    const sessions = [
      at("2026-12-04T15:00:00Z"), // Dec 4 in both zones
      at("2026-12-03T03:00:00Z"), // Dec 2 in New York, Dec 3 in Vietnam
    ];
    expect(calculateConsecutiveStreakDays(sessions, "America/New_York", now)).toBe(1);
    expect(calculateConsecutiveStreakDays(sessions, VN, now)).toBe(2);
  });

  it("keeps the streak alive until today ends", () => {
    const now = new Date("2026-12-05T03:00:00Z");
    expect(calculateConsecutiveStreakDays([at("2026-12-04T10:00:00Z")], VN, now)).toBe(1);
    expect(calculateConsecutiveStreakDays([at("2026-12-03T10:00:00Z")], VN, now)).toBe(0);
  });
});

describe("toZonedDayKey", () => {
  it("uses the day of the given zone across the UTC midnight", () => {
    expect(toZonedDayKey(new Date("2026-12-04T16:59:00Z"), VN)).toBe("2026-12-04");
    expect(toZonedDayKey(new Date("2026-12-04T17:00:00Z"), VN)).toBe("2026-12-05");
    expect(toZonedDayKey(new Date("2026-12-05T03:00:00Z"), "America/New_York")).toBe("2026-12-04");
    expect(toZonedDayKey(new Date("invalid"), VN)).toBeNull();
  });

  it("falls back to UTC for an unknown zone instead of throwing", () => {
    expect(toZonedDayKey(new Date("2026-12-04T23:30:00Z"), "Mars/Olympus_Mons")).toBe("2026-12-04");
  });
});
