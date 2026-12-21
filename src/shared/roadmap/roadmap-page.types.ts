import type { RoadmapGenerationView } from "./roadmap-generation";
export type WeekState = "complete" | "active" | "planned";

export interface WeekSummary {
  number: number;
  label: string;
  state: WeekState;
}

export type SessionStatus = "complete" | "next" | "planned" | "rest" | "skipped" | "stopped";

export interface PrintExerciseItem {
  phase: "warmup" | "main" | "cooldown";
  name: string;
  sets: number;
  reps: number;
  durationSeconds?: number;
  weightKg?: number;
  restSec: number;
  notes?: string;
}

export interface SessionSummary {
  id: string;
  day: string;
  date: string;
  title: string;
  time: string;
  duration: number | null;
  targetRpe: number | null;
  muscles: string[];
  status: SessionStatus;
  reasoning?: string;
  isAdapted?: boolean;
  /** Active-recovery session (mobility, stretching, easy cardio), not a training one. */
  isRecovery?: boolean;
  /** Added by the athlete, not scheduled by the coach. */
  isAdHoc?: boolean;
  exercises?: PrintExerciseItem[];
}

export interface ContextItem {
  id: string;
  iconName: "calendar-range" | "gauge" | "sparkles" | "activity";
  title: string;
  description: string;
}

export interface RoadmapPageData {
  activeWeek: number;
  weeks: WeekSummary[];
  allWeeks?: ScheduleWeek[];
  currentWeekSessions: SessionSummary[];
  currentWeekLabel: string;
  currentWeekDateRange: string;
  contextItems: ContextItem[];
  error?: {
    type: "CONNECTION_ERROR" | "NO_ROADMAP";
    message: string;
  };
  /** Without a roadmap: the latest generation and what the profile still needs. */
  generation?: RoadmapGenerationView | null;
  missingFields?: string[];
}

/** One week of the full four-week schedule. */
export interface ScheduleWeek {
  dateRange: string;
  label: string;
  number: number;
  sessions: SessionSummary[];
  state: WeekState;
}

export interface SchedulePageData {
  activeWeek: number;
  weeks: ScheduleWeek[];
}

export interface PrescribedExercise {
  exerciseId: string;
  name: string;
  prescription: string;
  rest: string;
  notes: string;
}

export interface ReadinessNote {
  variant: "safe" | "warning";
  title: string;
  description: string;
}

export interface FeatureNote {
  id: string;
  icon: "camera" | "zap" | "info";
  title: string;
  description: string;
}

export interface SessionPlanPageData {
  sessionPlanId: string;
  title: string;
  day: string;
  date: string;
  duration: number | null;
  targetRpe: number | null;
  /** Empty for an ad-hoc session: the view describes it. */
  sessionDescription: string;
  isAdHoc?: boolean;
  exercises: PrescribedExercise[];
  readinessNote: ReadinessNote;
  featureNotes: FeatureNote[];
  preSessionChecks: string[];
  startWorkoutHref: string;
}
