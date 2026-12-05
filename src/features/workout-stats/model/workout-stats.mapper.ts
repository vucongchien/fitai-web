import { formatRangeLabel } from "@/features/nutrition/model/nutrition-page.mapper";
import type { WorkoutStatsData } from "@/features/workout-stats/model/workout-stats.types";
import type { SessionPlanRow } from "@/shared/api/bff/aggregate/workout-adherence";
import { planAdherence } from "@/shared/api/bff/aggregate/workout-adherence";
import type { DayKey } from "@/shared/calendar/day-key";
import { dayKeyFromCalendarDate, weekStartKey } from "@/shared/calendar/day-key";
import type { TrainingInsights } from "@/shared/training/training-insights";

function weekOf(key: DayKey): { start: DayKey; end: DayKey } {
  const start = weekStartKey(key) ?? key;
  return { start, end: addDays(start, 6) };
}

function addDays(key: DayKey, days: number): DayKey {
  const date = new Date(`${key}T00:00:00Z`);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

function plansBetween(plans: readonly SessionPlanRow[], start: DayKey, end: DayKey) {
  return plans.filter((plan) => {
    const key = dayKeyFromCalendarDate(plan.scheduledDate);
    return key !== null && key >= start && key <= end;
  });
}

// Counts the Monday-to-Sunday week, or the first planned week when this one has no plan.
export function weeklyPlanAdherence(plans: readonly SessionPlanRow[], today: DayKey) {
  let { start, end } = weekOf(today);
  let targetPlans = plansBetween(plans, start, end);

  if (targetPlans.length === 0) {
    const nextPlanned = plans
      .map((plan) => dayKeyFromCalendarDate(plan.scheduledDate))
      .filter((key): key is DayKey => key !== null && key > end)
      .sort((a, b) => a.localeCompare(b))[0];
    if (nextPlanned) {
      ({ start, end } = weekOf(nextPlanned));
      targetPlans = plansBetween(plans, start, end);
    }
  }

  return { adherence: planAdherence(targetPlans), start, end };
}

export function adaptWorkoutStatsData(
  plans: readonly SessionPlanRow[],
  today: DayKey,
  training: TrainingInsights,
): WorkoutStatsData {
  const { adherence, start, end } = weeklyPlanAdherence(plans, today);
  return { adherence, dateLabel: formatRangeLabel(start, end), training };
}
