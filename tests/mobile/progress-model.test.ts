// @vitest-environment node
import { create } from "@bufbuild/protobuf";
import { timestampFromDate } from "@bufbuild/protobuf/wkt";
import { expect, it } from "vitest";

import {
  calorieTrend,
  loadedWorkoutStats,
  metricTrend,
  trainingDays,
  trendChart,
} from "../../apps/mobile/src/profile/progress-model";
import { MealLogItemSchema } from "../../src/shared/api/gen/contracts/core/nutrition/v1/message/nutrition_messages_pb";
import { WorkoutSessionSummarySchema } from "../../src/shared/api/gen/contracts/core/workout_execution/v1/message/workout_execution_messages_pb";
import { PeriodicMetricSchema } from "../../src/shared/api/gen/contracts/supporting/profile/v1/message/profile_messages_pb";

it("filters missing metrics and invalid dates, deduplicates and preserves chronological measurement changes", () => {
  const point = (id: string, loggedAt: string, weightKg: number, bodyFatPercent = 0) =>
    create(PeriodicMetricSchema, { id, loggedAt, weightKg, bodyFatPercent });
  const input = [
    point("b", "2026-12-02", 75, 18),
    point("a", "2026-11-20", 78),
    point("b", "2026-12-02", 74, 17),
    point("bad", "invalid", 90),
    point("old", "2025-01-01", 90),
    point("future", "2027-01-01", 90),
  ];
  const now = Date.parse("2026-12-03");
  expect(metricTrend(input, "weightKg", 30, now).map((point) => point.value)).toEqual([78, 74]);
  expect(metricTrend(input, "bodyFatPercent", 30, now).map((point) => point.value)).toEqual([17]);
  expect(input[0].id).toBe("b");
});

it("plots flat and single measurements without NaN and bounds chart work for long histories", () => {
  const points = Array.from({ length: 150 }, (_, index) => ({
    id: String(index),
    time: index,
    value: 75,
  }));
  expect(trendChart(points).points).toHaveLength(120);
  expect(
    trendChart(points).points.every((point) => point.y === 72 && Number.isFinite(point.x)),
  ).toBe(true);
  expect(trendChart(points.slice(0, 1)).points[0].x).toBe(160);
  expect(trendChart([]).points).toEqual([]);
  expect(trendChart(points, 500).goalY).toBe(12);
  expect(trendChart(points, 0).goalY).toBeUndefined();
});

it("summarizes only loaded unique workouts and uses UTC training days", () => {
  const session = create(WorkoutSessionSummarySchema, {
    sessionId: "first",
    totalSets: 4,
    totalVolume: 800,
    date: timestampFromDate(new Date("2026-12-02T23:30:00Z")),
  });
  const other = create(WorkoutSessionSummarySchema, {
    sessionId: "second",
    totalSets: 2,
    totalVolume: 300,
    date: timestampFromDate(new Date("2026-12-02T01:00:00Z")),
  });
  expect(loadedWorkoutStats([session, session, other])).toEqual({
    count: 2,
    sets: 6,
    volume: 1100,
    activeDays: 1,
  });
  expect(trainingDays([session, session, other], "2026-12-03").slice(-2)).toEqual([
    { day: "2026-12-02", count: 2 },
    { day: "2026-12-03", count: 0 },
  ]);
});

it("aggregates calories on UTC days and excludes duplicate or out-of-range meals", () => {
  const meal = (id: string, loggedAt: string, calories: number) =>
    create(MealLogItemSchema, { mealLogId: id, loggedAt, calories });
  const first = meal("a", "2026-11-30T01:00:00+07:00", 260);
  const points = calorieTrend(
    [
      first,
      first,
      meal("b", "2026-11-29T18:03:00Z", 400),
      meal("old", "2026-11-01T18:03:00Z", 900),
      meal("invalid", "bad", 900),
    ],
    "2026-12-02",
  );
  expect(points).toEqual([{ id: "2026-11-29", time: Date.parse("2026-11-29"), value: 660 }]);
});
