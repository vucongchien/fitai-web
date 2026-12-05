import type { Adherence } from "@/shared/api/bff/aggregate/workout-adherence";
import type { TrainingInsights } from "@/shared/training/training-insights";

export interface WorkoutStatsData {
  adherence: Adherence;
  /** The Monday-to-Sunday week the ring counts, e.g. "30 November – 6 December". */
  dateLabel: string;
  /** What was actually logged this week, independent of the plan. */
  training: TrainingInsights;
  error?: {
    type: "CONNECTION_ERROR" | "NO_ROADMAP";
    message: string;
  };
}
