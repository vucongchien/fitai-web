import type { CheckInView } from "@/features/check-in/model/check-in.types";
import type { RoadmapGenerationView } from "@/shared/roadmap/roadmap-generation";

export type TodayItemCategory = "meal" | "snack" | "workout";

export type SessionStatus = "complete" | "next" | "planned" | "rest" | "skipped";

export interface TodayTimelineItem {
  id: string;
  time: string;
  title: string;
  subtitle: string;
  category: TodayItemCategory;
  status: SessionStatus;
  href?: string;
}

export interface LastWorkout {
  /** ISO timestamp of the session; absent when the service gave none. */
  date?: string;
  totalSets: number;
  /** Zero means not measured (bodyweight work). */
  totalVolumeKg: number;
  /** Zero means not measured (no camera). */
  formScore: number;
}

export interface NextWorkout {
  /** Day key, YYYY-MM-DD. */
  date: string;
  title: string;
  href: string;
}

export interface NutritionSummary {
  loggedKcal: number;
  targetKcal: number;
}

export interface QuickAction {
  id: string;
  label: string;
  href: string;
  icon: "dumbbell" | "scale" | "utensils" | "plus";
  colorVariant: string;
}

export interface StreakInfo {
  days: number;
}

export interface MuscleGroupCategoryItem {
  id: string;
  name: string;
  labelVi: string;
  icon: string;
  bgGradient: string;
  accentColor: string;
  queryParam: string;
  href?: string;
}

export interface FeaturedExerciseItem {
  id: string;
  name: string;
  muscleGroup: string;
  equipment: string;
  prescription?: string;
  isWeighted: boolean;
  hasAiSupported?: boolean;
  imageUrl?: string;
}

export interface HomePageData {
  hasActiveRoadmap?: boolean;
  streak: StreakInfo;
  gamification?: {
    streakDays: number;
    isActiveToday: boolean;
    coins: number;
  };
  coachNote: string | null;
  checkIn?: CheckInView;
  coachStyle?: string;
  userName?: string;
  profileCompletionRate: number;
  /** The latest background roadmap generation (null when none). */
  generation?: RoadmapGenerationView | null;
  /** Profile field codes still missing; the plan and the menu start once it is empty. */
  missingFields?: string[];
  todayTimeline: TodayTimelineItem[];
  lastWorkout: LastWorkout | null;
  /** The next scheduled session, set only when today has none. */
  nextWorkout: NextWorkout | null;
  nutritionSummary: NutritionSummary;
  quickActions: QuickAction[];
  featuredExercises: FeaturedExerciseItem[];
  muscleGroups: MuscleGroupCategoryItem[];
  error?: {
    type: "CONNECTION_ERROR" | "NO_ROADMAP";
    message: string;
  };
}
