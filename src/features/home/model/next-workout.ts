import type { NextWorkout } from "@/features/home/model/home-page.types";

interface DateParts {
  year: number;
  month: number;
  day: number;
}

export interface NextWorkoutSession {
  sessionPlanId?: string;
  targetMuscleGroups?: readonly string[];
  completed?: boolean;
  recovery?: boolean;
}

export interface NextWorkoutDay {
  scheduledDate?: DateParts;
  sessions: readonly NextWorkoutSession[];
}

function dayKey({ year, month, day }: DateParts): string {
  return `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
}

/** The first unfinished training session dated after today, or null when none is left. */
export function findNextWorkout(
  days: readonly NextWorkoutDay[],
  todayKey: string,
  labelMuscle: (code: string) => string,
): NextWorkout | null {
  const upcoming = days
    .filter((d) => d.scheduledDate && dayKey(d.scheduledDate) > todayKey)
    .toSorted((a, b) => dayKey(a.scheduledDate!).localeCompare(dayKey(b.scheduledDate!)));
  for (const day of upcoming) {
    const session = day.sessions.find(
      (s) => !s.completed && !s.recovery && (s.targetMuscleGroups?.length ?? 0) > 0,
    );
    if (session) {
      return {
        date: dayKey(day.scheduledDate!),
        title: session.targetMuscleGroups!.map(labelMuscle).join(", "),
        href: session.sessionPlanId ? `/roadmap/${session.sessionPlanId}` : "/roadmap",
      };
    }
  }
  return null;
}
