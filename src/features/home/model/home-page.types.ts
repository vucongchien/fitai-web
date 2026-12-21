import type { CheckInView } from "@/features/check-in/model/check-in.types";
import type { HomeGamificationVM } from "@/features/gamification/model/gamification.types";
import type { RoadmapGenerationView } from "@/shared/roadmap/roadmap-generation";

export type TodayItemCategory = "meal" | "snack" | "workout";

export type SessionStatus = "complete" | "next" | "planned" | "rest" | "skipped";

export interface TodayTimelineItem {
  id: string;
  time: string;
  title: string;
  /** Empty for an ad-hoc session: the view describes it. */
  subtitle: string;
  isAdHoc?: boolean;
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
  formScore: number | null;
}

export interface NextWorkout {
  /** Day key, YYYY-MM-DD. */
  date: string;
  title: string;
  href: string;
}

export interface NutritionSummary {
  loggedKcal: number;
}

export interface QuickAction {
  id: string;
  label: string;
  href: string;
  icon: "dumbbell" | "scale" | "utensils" | "plus";
  colorVariant: string;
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
  gamification?: HomeGamificationVM;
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
