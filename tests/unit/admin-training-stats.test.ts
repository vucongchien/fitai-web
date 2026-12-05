import { describe, expect, it } from "vitest";

import {
  getTrainingCompletionRate,
  getTrainingSessionTotals,
} from "@/features/admin/model/training-stats";

describe("admin training statistics", () => {
  it("divides the total completions by all finalized sessions, excluding in-progress sessions", () => {
    const totals = getTrainingSessionTotals([
      { completed: 1n, aborted: 0n, anomalous: 0n, inProgress: 30n },
      { completed: 1n, aborted: 4n, anomalous: 4n, inProgress: 0n },
    ]);

    expect(totals).toEqual({
      completed: 2n,
      aborted: 4n,
      anomalous: 4n,
      inProgress: 30n,
      total: 40n,
    });
    expect(getTrainingCompletionRate(totals)).toBe(0.2);
  });

  it("distinguishes no finalized sessions from a measured zero percent", () => {
    const empty = getTrainingSessionTotals([]);
    expect(getTrainingCompletionRate(empty)).toBeNull();
    expect(getTrainingCompletionRate({ ...empty, inProgress: 3n })).toBeNull();
    expect(getTrainingCompletionRate({ ...empty, aborted: 3n })).toBe(0);
  });
});
