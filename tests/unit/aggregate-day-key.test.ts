import { describe, expect, it } from "vitest";

import {
  clockLabel,
  dayKeyFromCalendarDate,
  dayKeyFromLoggedAt,
  dayKeyFromTimestamp,
  dayKeyRange,
  mealHistoryRequestRange,
  minutesOfDay,
  resolveTimeZone,
  weekdayLabel,
} from "@/shared/calendar/day-key";

const VN = "Asia/Ho_Chi_Minh";

describe("day-key normalization", () => {
  it("converts google.protobuf.Timestamp to a day key", () => {
    // 2026-08-06T04:00:00Z
    expect(dayKeyFromTimestamp({ seconds: 1_785_988_800 })).toBe("2026-08-06");
  });

  it("accepts bigint seconds from protoc-gen-es", () => {
    expect(dayKeyFromTimestamp({ seconds: 1_785_988_800n })).toBe("2026-08-06");
  });

  it("returns null for a missing timestamp", () => {
    expect(dayKeyFromTimestamp()).toBeNull();
  });

  it("converts google.type.Date to a day key with zero padding", () => {
    expect(dayKeyFromCalendarDate({ day: 6, month: 8, year: 2026 })).toBe("2026-08-06");
  });

  it("rejects the all-zero proto default rather than inventing a date", () => {
    expect(dayKeyFromCalendarDate({ day: 0, month: 0, year: 0 })).toBeNull();
  });

  it("reads a logged_at instant on the Vietnam calendar", () => {
    expect(dayKeyFromLoggedAt("2026-08-06T07:30:00Z", VN)).toBe("2026-08-06");
    // 06:30 on 5 Dec in Vietnam is still 4 Dec in UTC.
    expect(dayKeyFromLoggedAt("2026-12-04T23:30:00Z", VN)).toBe("2026-12-05");
    expect(dayKeyFromLoggedAt("2026-12-05T06:30:00+07:00", VN)).toBe("2026-12-05");
  });

  it("reads a logged_at instant in the user's own zone", () => {
    expect(dayKeyFromLoggedAt("2026-12-05T01:00:00Z", "America/New_York")).toBe("2026-12-04");
    expect(clockLabel("2026-12-05T01:00:00Z", "America/New_York")).toBe("20:00");
  });

  it("resolves a profile zone, falling back to UTC", () => {
    expect(resolveTimeZone("America/New_York")).toBe("America/New_York");
    expect(resolveTimeZone("")).toBe("UTC");
    expect(resolveTimeZone(undefined)).toBe("UTC");
    expect(resolveTimeZone("Mars/Olympus_Mons")).toBe("UTC");
  });

  it("widens a meal history request so UTC day bounds cover any zone", () => {
    expect(mealHistoryRequestRange(new Date("2026-12-05T03:00:00Z"), 7)).toStrictEqual({
      startDate: "2026-11-27",
      endDate: "2026-12-07",
    });
  });

  it("keeps the written date of a logged_at without a time zone", () => {
    expect(dayKeyFromLoggedAt("2026-12-04T23:30:00", VN)).toBe("2026-12-04");
  });

  it("falls back to the leading date when logged_at is not a parseable timestamp", () => {
    expect(dayKeyFromLoggedAt("2026-08-06 morning", VN)).toBe("2026-08-06");
  });

  it("returns null for empty logged_at", () => {
    expect(dayKeyFromLoggedAt("", VN)).toBeNull();
    expect(dayKeyFromLoggedAt(undefined, VN)).toBeNull();
  });

  it("orders meals by minutes of day and sorts unparseable values last", () => {
    expect(minutesOfDay("2026-08-06T00:30:00Z", VN)).toBe(450);
    expect(minutesOfDay("2026-08-06 07:30", VN)).toBe(450);
    expect(minutesOfDay("nonsense", VN)).toBe(Number.MAX_SAFE_INTEGER);
  });

  it("formats a clock label", () => {
    expect(clockLabel("2026-08-06T00:05:00Z", VN)).toBe("07:05");
    expect(clockLabel("2026-12-04T23:30:00Z", VN)).toBe("06:30");
    expect(clockLabel("nonsense", VN)).toBeNull();
  });

  it("builds an inclusive trailing range, oldest first", () => {
    expect(dayKeyRange("2026-08-06", 3)).toStrictEqual(["2026-08-04", "2026-08-05", "2026-08-06"]);
  });

  it("crosses a month boundary correctly", () => {
    expect(dayKeyRange("2026-08-02", 3)).toStrictEqual(["2026-07-31", "2026-08-01", "2026-08-02"]);
  });

  it("returns an empty range for a non-positive length", () => {
    expect(dayKeyRange("2026-08-06", 0)).toStrictEqual([]);
  });

  it("labels weekdays", () => {
    expect(weekdayLabel("2026-08-06")).toBe("Thu");
  });
});
