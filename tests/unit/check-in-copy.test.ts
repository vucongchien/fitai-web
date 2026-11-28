import { describe, expect, it } from "vitest";

import { checkInCopy } from "@/features/check-in/domain/check-in-copy";

describe("checkInCopy", () => {
  it("returns the headline for each coach style", () => {
    expect(checkInCopy("MISSED_STREAK", "STRICT").headline).toBe(
      "Three sessions missed. Back at it this week — I'll lighten the load.",
    );
    expect(checkInCopy("MISSED_STREAK", "SCIENTIFIC").headline).toContain("training tolerance");
  });

  it("checkInCopy falls back to MOTIVATIONAL", () => {
    const expected = "Busy few days? No stress — let's ease back in together.";
    expect(checkInCopy("MISSED_STREAK", "").headline).toBe(expected);
    expect(checkInCopy("MISSED_STREAK", "whatever").headline).toBe(expected);
    expect(checkInCopy("MISSED_STREAK", "MOTIVATIONAL").headline).toBe(expected);
  });

  it("accepts a differently cased style", () => {
    expect(checkInCopy("MISSED_STREAK", "Strict").headline).toContain("Three sessions missed");
  });

  it("words the stuck-slot headline with the day", () => {
    expect(checkInCopy("STUCK_SLOT", "MOTIVATIONAL", "Wednesday").headline).toBe(
      "Wednesdays don't seem to work for you. Want to move that session?",
    );
    expect(checkInCopy("STUCK_SLOT", "unknown", "Monday").headline).toContain("Mondays");
  });
});
