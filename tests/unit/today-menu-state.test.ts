import { describe, expect, it } from "vitest";

import { todayMenuState } from "@/features/nutrition/model/today-menu-state";

const now = Date.parse("2026-11-30T08:00:00Z");

describe("todayMenuState", () => {
  it("is ready when today's menu exists", () => {
    expect(
      todayMenuState({ hasMenu: true, missingFields: ["height"], profileUpdatedAt: "", now }),
    ).toBe("ready");
  });

  it("asks for the details a menu still needs", () => {
    expect(
      todayMenuState({ hasMenu: false, missingFields: ["height"], profileUpdatedAt: "", now }),
    ).toBe("incomplete");
  });

  it("is preparing for two minutes after the profile became complete, then offers to build it", () => {
    const at = (minutesAgo: number) => new Date(now - minutesAgo * 60_000).toISOString();
    expect(
      todayMenuState({ hasMenu: false, missingFields: [], profileUpdatedAt: at(1), now }),
    ).toBe("preparing");
    expect(
      todayMenuState({ hasMenu: false, missingFields: [], profileUpdatedAt: at(3), now }),
    ).toBe("missing");
    expect(todayMenuState({ hasMenu: false, missingFields: [], profileUpdatedAt: "", now })).toBe(
      "missing",
    );
  });
});
