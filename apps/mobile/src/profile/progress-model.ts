import { timestampDate } from "@bufbuild/protobuf/wkt";
import type { MealLogItem } from "@fitai/contracts/contracts/core/nutrition/v1/message/nutrition_messages_pb";
import type { WorkoutSessionSummary } from "@fitai/contracts/contracts/core/workout_execution/v1/message/workout_execution_messages_pb";
import type { PeriodicMetric } from "@fitai/contracts/contracts/supporting/profile/v1/message/profile_messages_pb";

import {
  dayKeyFromTimestamp,
  dayKeyRange,
  toDayKey,
} from "../../../../src/shared/api/bff/aggregate/day-key";

export type MetricName = "weightKg" | "bodyFatPercent";
export type TrendPoint = { id: string; time: number; value: number };

export function calorieTrend(meals: MealLogItem[], end: string): TrendPoint[] {
  const days = new Set(dayKeyRange(end, 14));
  const totals = new Map<string, number>();
  for (const meal of new Map(
    meals.filter((item) => item.mealLogId).map((item) => [item.mealLogId, item]),
  ).values()) {
    const day = toDayKey(new Date(meal.loggedAt));
    if (day && days.has(day) && Number.isFinite(meal.calories) && meal.calories > 0)
      totals.set(day, (totals.get(day) ?? 0) + meal.calories);
  }
  return [...totals]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([id, value]) => ({
      id,
      value,
      time: Date.parse(`${id}T00:00:00Z`),
    }));
}

export function trainingDays(sessions: WorkoutSessionSummary[], end: string) {
  const counts = new Map<string, number>();
  for (const row of new Map(sessions.map((item) => [item.sessionId, item])).values()) {
    const day = dayKeyFromTimestamp(row.date);
    if (day) counts.set(day, (counts.get(day) ?? 0) + 1);
  }
  return dayKeyRange(end, 84).map((day) => ({ day, count: counts.get(day) ?? 0 }));
}

export function metricTrend(
  metrics: PeriodicMetric[],
  field: MetricName,
  days: number,
  now = Date.now(),
): TrendPoint[] {
  const minimum = days > 0 ? now - days * 86_400_000 : -Infinity;
  return [...new Map(metrics.map((item) => [item.id, item])).values()]
    .map((item) => ({ id: item.id, time: Date.parse(item.loggedAt), value: item[field] }))
    .filter(
      (point) =>
        Number.isFinite(point.time) &&
        point.time >= minimum &&
        point.time <= now &&
        Number.isFinite(point.value) &&
        point.value > 0,
    )
    .sort((a, b) => a.time - b.time || a.id.localeCompare(b.id));
}

export function trendChart(points: TrendPoint[], goal?: number, width = 320, height = 144) {
  const visible = points.slice(-120);
  if (!visible.length) return { points: [], goalY: undefined };
  const times = visible.map((point) => point.time);
  const values = visible.map((point) => point.value);
  const validGoal = goal && Number.isFinite(goal) && goal > 0 ? goal : undefined;
  if (validGoal !== undefined) values.push(validGoal);
  const first = Math.min(...times),
    last = Math.max(...times);
  const low = Math.min(...values),
    high = Math.max(...values);
  const y = (value: number) =>
    low === high ? height / 2 : 12 + ((high - value) / (high - low)) * (height - 24);
  return {
    points: visible.map((point) => ({
      ...point,
      x: first === last ? width / 2 : 12 + ((point.time - first) / (last - first)) * (width - 24),
      y: y(point.value),
    })),
    goalY: validGoal === undefined ? undefined : y(validGoal),
  };
}

export function loadedWorkoutStats(sessions: WorkoutSessionSummary[]) {
  const unique = [...new Map(sessions.map((session) => [session.sessionId, session])).values()];
  return {
    count: unique.length,
    sets: unique.reduce(
      (total, item) =>
        total + (Number.isFinite(item.totalSets) && item.totalSets > 0 ? item.totalSets : 0),
      0,
    ),
    volume: unique.reduce(
      (total, item) =>
        total + (Number.isFinite(item.totalVolume) && item.totalVolume > 0 ? item.totalVolume : 0),
      0,
    ),
    activeDays: new Set(
      unique.flatMap((item) =>
        item.date ? [timestampDate(item.date).toISOString().slice(0, 10)] : [],
      ),
    ).size,
  };
}
