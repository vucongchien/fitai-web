import { describe, expect, it } from "vitest";

import type { SessionPlanRow } from "@/shared/api/bff/aggregate/workout-adherence";
import {
  flattenSessionPlans,
  planAdherence,
  SESSION_PLAN_STATUS,
  toAdherence,
} from "@/shared/api/bff/aggregate/workout-adherence";

function plan(day: number, status: number, id = `s-${day}-${status}`): SessionPlanRow {
  return {
    scheduledDate: { day, month: 8, year: 2026 },
    sessionPlanId: id,
    status,
  };
}

describe(toAdherence, () => {
  it("computes an integer percentage", () => {
    expect(toAdherence(9, 12)).toStrictEqual({ completed: 9, percentage: 75, scheduled: 12 });
  });

  it("returns zero rather than dividing by zero", () => {
    expect(toAdherence(0, 0).percentage).toBe(0);
    expect(toAdherence(5, 0).percentage).toBe(0);
  });

  it("clamps above one hundred", () => {
    expect(toAdherence(14, 10).percentage).toBe(100);
  });
});

describe(flattenSessionPlans, () => {
  it("walks weekPlans -> dayPlans -> sessionPlans", () => {
    const plans = flattenSessionPlans({
      weekPlans: [
        { dayPlans: [{ sessionPlans: [plan(3, SESSION_PLAN_STATUS.COMPLETED)] }] },
        {
          dayPlans: [
            { sessionPlans: [plan(5, SESSION_PLAN_STATUS.PENDING)] },
            { sessionPlans: [] },
          ],
        },
      ],
    });

    expect(plans).toHaveLength(2);
  });

  it("tolerates a roadmap with no weeks, days, or sessions", () => {
    expect(flattenSessionPlans({})).toStrictEqual([]);
    expect(flattenSessionPlans({ weekPlans: [{}] })).toStrictEqual([]);
    expect(flattenSessionPlans({ weekPlans: [{ dayPlans: [{}] }] })).toStrictEqual([]);
  });
});

describe(planAdherence, () => {
  it("counts only COMPLETED toward the numerator", () => {
    const plans = [
      plan(3, SESSION_PLAN_STATUS.COMPLETED),
      plan(4, SESSION_PLAN_STATUS.SKIPPED),
      plan(5, SESSION_PLAN_STATUS.PENDING),
      plan(6, SESSION_PLAN_STATUS.ABORTED),
    ];

    // Skipped and aborted were still scheduled, so they stay in the denominator.
    expect(planAdherence(plans)).toStrictEqual({ completed: 1, percentage: 25, scheduled: 4 });
  });

  it("returns zero percent for an empty plan set", () => {
    expect(planAdherence([])).toStrictEqual({ completed: 0, percentage: 0, scheduled: 0 });
  });
});
