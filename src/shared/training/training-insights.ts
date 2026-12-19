import type { GetTrainingProgressResponse } from "@/shared/api/gen/contracts/core/workout_execution/v1/message/workout_execution_messages_pb";
import { MUSCLE_GROUP_OPTIONS } from "@/shared/exercise/taxonomy";

export interface SetRange {
  min: number;
  max: number;
}

export interface MuscleWeekSets {
  /** Taxonomy code such as `CHEST`; `UNSPECIFIED` when the catalog could not say. */
  muscle: string;
  label: string;
  sets: number;
}

export interface TrainingWeekSummary {
  weekStart: string;
  label: string;
  sessions: number;
  sets: number;
  minutes: number;
  muscles: MuscleWeekSets[];
}

export interface StrengthTrendPoint {
  weekStart: string;
  label: string;
  oneRepMaxKg: number;
}

export interface ExerciseStrengthSummary {
  exerciseId: string;
  name: string;
  points: StrengthTrendPoint[];
}

export type TrainingInsights =
  | {
      status: "ready";
      /** Oldest first; the last entry is the current week. */
      weeks: TrainingWeekSummary[];
      strength: ExerciseStrengthSummary[];
      lifetimeSessions: number;
      lifetimeVolumeKg: number;
      exerciseDetailsUnavailable: boolean;
      setRange: SetRange;
    }
  | { status: "unavailable" };

const DEFAULT_SET_RANGE: SetRange = { min: 10, max: 20 };
const BEGINNER_SET_RANGE: SetRange = { min: 6, max: 12 };

export function weeklySetRange(experienceLevel: string | undefined): SetRange {
  return /beginner/i.test(experienceLevel ?? "") ? BEGINNER_SET_RANGE : DEFAULT_SET_RANGE;
}

export function muscleLabel(code: string): string {
  return MUSCLE_GROUP_OPTIONS.find((option) => option.code === code)?.label ?? "Other";
}

/** Short axis label in the Nutrition chart style, e.g. "11-30". */
export function weekLabel(weekStart: string): string {
  return /^\d{4}-\d{2}-\d{2}$/.test(weekStart) ? weekStart.slice(5) : weekStart;
}

export function mapTrainingInsights(
  response: GetTrainingProgressResponse,
  exerciseNames: ReadonlyMap<string, string>,
  experienceLevel: string | undefined,
): TrainingInsights {
  return {
    status: "ready",
    weeks: response.weeks.map((week) => ({
      weekStart: week.weekStart,
      label: weekLabel(week.weekStart),
      sessions: Number(week.sessions),
      sets: Number(week.sets),
      minutes: Number(week.minutes),
      muscles: week.muscleSets.map((muscle) => ({
        muscle: muscle.muscleGroup,
        label: muscleLabel(muscle.muscleGroup),
        sets: Number(muscle.sets),
      })),
    })),
    strength: response.strength.map((trend) => ({
      exerciseId: trend.exerciseId,
      name: exerciseNames.get(trend.exerciseId) ?? "Unnamed exercise",
      points: trend.points.map((point) => ({
        weekStart: point.weekStart,
        label: weekLabel(point.weekStart),
        oneRepMaxKg: Math.round(point.bestEstimatedOneRepMaxKg * 10) / 10,
      })),
    })),
    lifetimeSessions: Number(response.lifetimeSessions),
    lifetimeVolumeKg: Math.round(response.lifetimeVolumeKg),
    exerciseDetailsUnavailable: response.exerciseDetailsUnavailable,
    setRange: weeklySetRange(experienceLevel),
  };
}

export type SetStatus = "none" | "below" | "inRange" | "above";

export function classifySets(sets: number, range: SetRange): SetStatus {
  if (sets <= 0) {
    return "none";
  }
  if (sets < range.min) {
    return "below";
  }
  return sets > range.max ? "above" : "inRange";
}

/** Muscles trained in any listed week, most sets first, with zero for weeks they were skipped. */
export function trainedMuscles(weeks: readonly TrainingWeekSummary[]): MuscleWeekSets[] {
  const totals = new Map<string, MuscleWeekSets>();
  for (const week of weeks) {
    for (const muscle of week.muscles) {
      const total = totals.get(muscle.muscle) ?? { ...muscle, sets: 0 };
      total.sets += muscle.sets;
      totals.set(muscle.muscle, total);
    }
  }
  return [...totals.values()].toSorted((a, b) => b.sets - a.sets || a.label.localeCompare(b.label));
}

export function setsForMuscle(week: TrainingWeekSummary, muscle: string | null): number {
  if (!muscle) {
    return week.sets;
  }
  return week.muscles.find((entry) => entry.muscle === muscle)?.sets ?? 0;
}

/** Lifted volume in tonnes, or in kg below one tonne so small totals do not read as "0 t". */
export function formatLiftedVolume(volumeKg: number, locale = "en-US"): string {
  if (volumeKg < 1000) {
    return `${Math.round(volumeKg).toLocaleString(locale)} kg`;
  }
  const tonnes = volumeKg / 1000;
  return `${tonnes.toLocaleString(locale, { maximumFractionDigits: tonnes < 10 ? 1 : 0 })} t`;
}
