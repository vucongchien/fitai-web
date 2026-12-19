"use client";

import { ArrowRight } from "lucide-react";
import { useTranslations } from "next-intl";
import Link from "next/link";

import { CheckInCard } from "@/features/check-in/ui/check-in-card";
import type { HomePageData } from "@/features/home/model/home-page.types";
import { CoachNote } from "@/features/home/ui/coach-note";
import { CoachStatusCard } from "@/features/home/ui/coach-status-card";
import { ExerciseShowcaseSection } from "@/features/home/ui/exercise-showcase-section";
import { LastWorkoutSection } from "@/features/home/ui/last-workout-section";
import { MuscleGroupSelector } from "@/features/home/ui/muscle-group-selector";
import { NextWorkoutRow } from "@/features/home/ui/next-workout-row";
import { QuickActionsFab } from "@/features/home/ui/quick-actions-fab";
import { TodayTimeline } from "@/features/home/ui/today-timeline";
import { AIAdjustmentBanner } from "@/features/roadmap/ui/ai-adjustment-banner";
import { NAV_FORWARD } from "@/shared/ui/transition-types";

interface HomeViewProps {
  data: HomePageData;
}

export function HomeView({ data }: HomeViewProps) {
  const t = useTranslations("home");

  return (
    <div className="home-container space-y-6 px-5 sm:px-6 pb-8 bg-white">
      {data.checkIn ? (
        <CheckInCard checkIn={data.checkIn} coachStyle={data.coachStyle ?? ""} />
      ) : null}

      {/* Realtime AI Plan Adjustment Banner (Real Data 100%) */}
      <AIAdjustmentBanner />

      {/* Where the training plan stands: the one place that offers to create it */}
      <CoachStatusCard
        from="/home"
        generation={data.generation ?? null}
        hasActiveRoadmap={Boolean(data.hasActiveRoadmap)}
        missingFields={data.missingFields ?? []}
      />

      {/* AI Coach Greeting & Note */}
      <CoachNote message={data.coachNote} />

      {/* Today's Timeline & Evidence Sidebar (Single column stack in 640px card) */}
      <div className="flex flex-col gap-6">
        {/* Without a plan the coach status card above is the whole story. */}
        {data.hasActiveRoadmap || data.todayTimeline.length > 0 ? (
          <section className="content-section home-week">
            <div className="content-section__header">
              <h2>{t("schedule.title")}</h2>
            </div>

            {data.nextWorkout ? <NextWorkoutRow workout={data.nextWorkout} /> : null}

            <TodayTimeline items={data.todayTimeline} />

            {/* The empty (rest day) card carries its own roadmap button. */}
            {data.hasActiveRoadmap && data.todayTimeline.length > 0 ? (
              <Link className="text-action" href="/roadmap" transitionTypes={NAV_FORWARD}>
                <span>{t("schedule.openRoadmap")}</span>
                <ArrowRight aria-hidden="true" size={17} />
              </Link>
            ) : null}
          </section>
        ) : null}

        {data.lastWorkout ? <LastWorkoutSection workout={data.lastWorkout} /> : null}
      </div>

      {/* Target Muscle Group Categories (Navigates to /search with body filter applied!) */}
      {data.muscleGroups && data.muscleGroups.length > 0 ? (
        <MuscleGroupSelector categories={data.muscleGroups} />
      ) : null}

      {/* Featured Exercises & Recommended Workouts Showcase */}
      {data.featuredExercises && data.featuredExercises.length > 0 ? (
        <ExerciseShowcaseSection exercises={data.featuredExercises} />
      ) : null}

      <QuickActionsFab actions={data.quickActions} />
    </div>
  );
}
