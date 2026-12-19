"use client";

import { Plus } from "lucide-react";
import { useTranslations } from "next-intl";
import { useState } from "react";

import type { ProgressDashboardData } from "../model/types";
import { BodySilhouetteCard } from "./body-silhouette-card";
import { ConsistencyHeatmap } from "./consistency-heatmap";
import { GettingStartedCard } from "./getting-started-card";
import { KpiSummaryCards } from "./kpi-summary-cards";
import { LogMetricsModal } from "./log-metrics-modal";
import { MetricTrendSection } from "./metric-trend-section";
import { PhotoComparisonSlider } from "./photo-comparison-slider";
import { TrainingTrendSection } from "./training-trend-section";
import { TrainingUnavailableCard } from "./training-unavailable-card";
import { WeeklyGoalRing } from "./weekly-goal-ring";

interface ProgressDashboardViewProps {
  data: ProgressDashboardData;
}

export function ProgressDashboardView({ data }: ProgressDashboardViewProps) {
  const t = useTranslations("profile.progress.header");
  const [isLogModalOpen, setIsLogModalOpen] = useState(false);
  const training = data.training;
  const thisWeek = training.status === "ready" ? training.weeks.at(-1) : undefined;

  return (
    <div className="space-y-5 px-4 sm:px-6 pt-5 pb-10 bg-white">
      {/* Page Header */}
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-[var(--color-text)]">
            {t("title")}
          </h1>
          <p className="text-xs sm:text-sm text-neutral-500 mt-0.5">{t("subtitle")}</p>
        </div>

        <button
          type="button"
          onClick={() => setIsLogModalOpen(true)}
          className="inline-flex items-center gap-1.5 rounded-xl bg-[var(--color-action)] px-3.5 py-2 text-xs sm:text-sm font-bold text-white shadow-xs hover:bg-[var(--color-action-hover)] active:scale-98 transition-all cursor-pointer"
        >
          <Plus size={16} />
          {t("logCheckIn")}
        </button>
      </header>

      <GettingStartedCard
        hasWorkout={training.status === "ready" && training.lifetimeSessions > 0}
        hasBodyFat={data.currentBodyFatPercent > 0}
        hasPhoto={data.photos.length > 0}
        onOpenLogModal={() => setIsLogModalOpen(true)}
      />

      {data.weeklyGoal ? (
        <WeeklyGoalRing
          completed={data.weeklyGoal.completed}
          target={data.weeklyGoal.target}
          percentage={data.weeklyGoal.percentage}
        />
      ) : null}

      {/* KPI Summary Cards */}
      <KpiSummaryCards
        currentWeightKg={data.currentWeightKg}
        targetWeightKg={data.targetWeightKg}
        currentBodyFatPercent={data.currentBodyFatPercent}
        targetBodyFatPercent={data.targetBodyFatPercent}
        streakDays={data.streakDays}
        training={training}
        entries={data.entries}
        nutrition={data.nutrition}
      />

      {/* Interactive Body Silhouette & Composition */}
      <BodySilhouetteCard
        weightKg={data.currentWeightKg}
        heightCm={data.heightCm}
        bodyFatPercent={data.currentBodyFatPercent}
        preferredMuscleGroups={data.preferredMuscleGroups}
        activeInjuries={data.activeInjuries}
        gender={data.gender}
        catalogMuscles={data.catalogMuscles}
        muscleSets={thisWeek?.muscles}
        setRange={training.status === "ready" ? training.setRange : undefined}
      />

      {training.status === "ready" ? (
        <TrainingTrendSection
          weeks={training.weeks}
          strength={training.strength}
          setRange={training.setRange}
          exerciseDetailsUnavailable={training.exerciseDetailsUnavailable}
        />
      ) : (
        <TrainingUnavailableCard />
      )}

      {/* Single-Metric Trend Chart + Plain-Language Summary + Compact History Table */}
      <MetricTrendSection
        entries={data.entries}
        targetWeightKg={data.targetWeightKg}
        targetBodyFatPercent={data.targetBodyFatPercent}
        nutrition={data.nutrition}
      />

      {/* Before / After Comparison Photo Slider & Gallery */}
      <PhotoComparisonSlider photos={data.photos} onOpenLogModal={() => setIsLogModalOpen(true)} />

      {/* Workout Consistency Heatmap */}
      <ConsistencyHeatmap weeks={data.heatmapWeeks} />

      {/* Log Periodic Metrics Modal */}
      <LogMetricsModal
        isOpen={isLogModalOpen}
        onClose={() => setIsLogModalOpen(false)}
        defaultWeightKg={data.currentWeightKg}
        defaultBodyFatPercent={data.currentBodyFatPercent}
        defaultHeightCm={data.heightCm}
      />
    </div>
  );
}
