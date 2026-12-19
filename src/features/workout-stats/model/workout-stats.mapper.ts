import { formatRangeLabel } from "@/features/nutrition/model/nutrition-page.mapper";
import type { WorkoutStatsData } from "@/features/workout-stats/model/workout-stats.types";
import type { SessionPlanRow } from "@/shared/api/bff/aggregate/workout-adherence";
import { planAdherence } from "@/shared/api/bff/aggregate/workout-adherence";
import {
  SessionKind,
  SessionPlanSource,
} from "@/shared/api/gen/contracts/core/coaching/v1/message/coaching_messages_pb";
import type { CalendarDateLike, DayKey } from "@/shared/calendar/day-key";
import { dayKeyFromCalendarDate } from "@/shared/calendar/day-key";
import type { TrainingInsights } from "@/shared/training/training-insights";

/** Structural subset of a roadmap `WeekPlan`. */
export interface RoadmapWeekRow {
  startDate?: CalendarDateLike;
  dayPlans?: { sessionPlans?: SessionPlanRow[] }[];
}

function addDays(key: DayKey, days: number): DayKey {
  const date = new Date(`${key}T00:00:00Z`);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

function isCoachTraining(plan: SessionPlanRow): boolean {
  const scheduled =
    plan.source === undefined ||
    plan.source === SessionPlanSource.COACH_SCHEDULED ||
    plan.source === SessionPlanSource.UNSPECIFIED;
  return scheduled && plan.kind !== SessionKind.RECOVERY;
}

// Roadmap weeks start on the day the plan began, not on Monday, so the goal follows them.
export function weeklyPlanAdherence(weeks: readonly RoadmapWeekRow[], today: DayKey) {
  const dated = weeks
    .flatMap((week) => {
      const start = dayKeyFromCalendarDate(week.startDate);
      return start ? [{ week, start, end: addDays(start, 6) }] : [];
    })
    .sort((a, b) => a.start.localeCompare(b.start));

  const first = dated[0];
  if (!first) {
    return { adherence: planAdherence([]), start: today, end: today };
  }

  const current =
    dated.find(({ start, end }) => today >= start && today <= end) ??
    (today < first.start ? first : dated.at(-1)!);
  const plans = (current.week.dayPlans ?? [])
    .flatMap((day) => day.sessionPlans ?? [])
    .filter(isCoachTraining);

  return { adherence: planAdherence(plans), start: current.start, end: current.end };
}

export function adaptWorkoutStatsData(
  weeks: readonly RoadmapWeekRow[],
  today: DayKey,
  training: TrainingInsights,
): WorkoutStatsData {
  const { adherence, start, end } = weeklyPlanAdherence(weeks, today);
  return { adherence, dateLabel: formatRangeLabel(start, end), training };
}
