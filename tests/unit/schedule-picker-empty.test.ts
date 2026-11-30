import { describe, expect, it } from "vitest";

import { mapToWeekAvailability } from "@/features/onboarding/ui/components/scheduler/types";

describe("mapToWeekAvailability", () => {
  it("shows no day as selected when the athlete chose none", () => {
    for (const empty of [undefined, {}, []]) {
      const week = mapToWeekAvailability(empty);
      expect(Object.values(week).some((d) => d.enabled)).toBe(false);
    }
  });

  it("shows the chosen days", () => {
    const week = mapToWeekAvailability({ thu: ["06:00-07:00"] });
    expect(week.thu.enabled).toBe(true);
    expect(week.mon.enabled).toBe(false);
  });
});
