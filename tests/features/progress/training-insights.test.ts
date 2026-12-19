import { describe, expect, it } from "vitest";

import type { GetTrainingProgressResponse } from "@/shared/api/gen/contracts/core/workout_execution/v1/message/workout_execution_messages_pb";
import {
  classifySets,
  formatLiftedVolume,
  mapTrainingInsights,
  setsForMuscle,
  trainedMuscles,
  weeklySetRange,
} from "@/shared/training/training-insights";

const response = {
  weeks: [
    {
      weekStart: "2026-11-23",
      sessions: 3n,
      sets: 20n,
      minutes: 150n,
      muscleSets: [
        { muscleGroup: "CHEST", sets: 12n },
        { muscleGroup: "UNSPECIFIED", sets: 8n },
      ],
    },
    {
      weekStart: "2026-11-30",
      sessions: 1n,
      sets: 6n,
      minutes: 45n,
      muscleSets: [{ muscleGroup: "QUADRICEPS", sets: 6n }],
    },
  ],
  strength: [
    {
      exerciseId: "ex-bench",
      points: [{ weekStart: "2026-11-23", bestEstimatedOneRepMaxKg: 81.666 }],
    },
    { exerciseId: "ex-gone", points: [] },
  ],
  lifetimeSessions: 108n,
  lifetimeVolumeKg: 438_123.4,
  exerciseDetailsUnavailable: false,
} as unknown as GetTrainingProgressResponse;

describe("training-insights", () => {
  it("maps the training progress response for the view", () => {
    const insights = mapTrainingInsights(response, new Map([["ex-bench", "Bench Press"]]), "");

    expect(insights).toMatchObject({
      status: "ready",
      lifetimeSessions: 108,
      lifetimeVolumeKg: 438_123,
      setRange: { min: 10, max: 20 },
    });
    if (insights.status !== "ready") throw new Error("expected ready");
    expect(insights.weeks[0]).toMatchObject({
      label: "11-23",
      sessions: 3,
      sets: 20,
      minutes: 150,
    });
    expect(insights.weeks[0]?.muscles).toEqual([
      { muscle: "CHEST", label: "Chest", sets: 12 },
      { muscle: "UNSPECIFIED", label: "Other", sets: 8 },
    ]);
    expect(insights.strength[0]).toMatchObject({ name: "Bench Press" });
    expect(insights.strength[0]?.points[0]?.oneRepMaxKg).toBe(81.7);
    expect(insights.strength[1]?.name).toBe("Unnamed exercise");
  });

  it("lowers the recommended weekly sets for beginners", () => {
    expect(weeklySetRange("beginner")).toEqual({ min: 6, max: 12 });
    expect(weeklySetRange("advanced")).toEqual({ min: 10, max: 20 });
    expect(weeklySetRange(undefined)).toEqual({ min: 10, max: 20 });
  });

  it("classifies weekly sets against the range", () => {
    const range = { min: 10, max: 20 };
    expect(classifySets(0, range)).toBe("none");
    expect(classifySets(9, range)).toBe("below");
    expect(classifySets(10, range)).toBe("inRange");
    expect(classifySets(20, range)).toBe("inRange");
    expect(classifySets(21, range)).toBe("above");
  });

  it("filters weekly sets by muscle and lists every trained muscle", () => {
    const insights = mapTrainingInsights(response, new Map(), "");
    if (insights.status !== "ready") throw new Error("expected ready");
    const [first, second] = insights.weeks;

    expect(setsForMuscle(first!, null)).toBe(20);
    expect(setsForMuscle(first!, "QUADRICEPS")).toBe(0);
    expect(setsForMuscle(second!, "QUADRICEPS")).toBe(6);
    expect(trainedMuscles(insights.weeks).map((muscle) => muscle.muscle)).toEqual([
      "CHEST",
      "UNSPECIFIED",
      "QUADRICEPS",
    ]);
  });

  it("formats lifetime volume in tonnes, or kg below one tonne", () => {
    expect(formatLiftedVolume(438_123)).toBe("438 t");
    expect(formatLiftedVolume(2_450)).toBe("2.5 t");
    expect(formatLiftedVolume(850)).toBe("850 kg");
  });
});
