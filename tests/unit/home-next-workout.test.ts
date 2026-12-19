import { describe, expect, it } from "vitest";

import { findNextWorkout } from "@/features/home/model/next-workout";

const label = (code: string) => code.toLowerCase();
const date = (day: number) => ({ year: 2026, month: 12, day });

describe("findNextWorkout", () => {
  it("picks the earliest unfinished training session after today", () => {
    const next = findNextWorkout(
      [
        {
          scheduledDate: date(23),
          sessions: [{ sessionPlanId: "b", targetMuscleGroups: ["LEGS"] }],
        },
        {
          scheduledDate: date(19),
          sessions: [{ sessionPlanId: "t", targetMuscleGroups: ["BACK"] }],
        },
        {
          scheduledDate: date(21),
          sessions: [{ sessionPlanId: "a", targetMuscleGroups: ["CHEST", "TRICEPS"] }],
        },
      ],
      "2026-12-19",
      label,
    );
    expect(next).toEqual({ date: "2026-12-21", title: "chest, triceps", href: "/roadmap/a" });
  });

  it("skips completed, recovery and empty sessions", () => {
    const next = findNextWorkout(
      [
        {
          scheduledDate: date(20),
          sessions: [
            { sessionPlanId: "done", targetMuscleGroups: ["BACK"], completed: true },
            { sessionPlanId: "rec", targetMuscleGroups: ["CORE"], recovery: true },
            { sessionPlanId: "none", targetMuscleGroups: [] },
          ],
        },
        {
          scheduledDate: date(22),
          sessions: [{ sessionPlanId: "ok", targetMuscleGroups: ["LEGS"] }],
        },
      ],
      "2026-12-19",
      label,
    );
    expect(next?.href).toBe("/roadmap/ok");
  });

  it("returns null when nothing is left in the plan", () => {
    expect(findNextWorkout([], "2026-12-19", label)).toBeNull();
  });
});
