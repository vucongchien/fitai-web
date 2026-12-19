import { Check, Layers, Timer } from "lucide-react";
import { useTranslations } from "next-intl";
import Link from "next/link";

import type { WorkoutStatsData } from "@/features/workout-stats/model/workout-stats.types";
import { progressMascots } from "@/shared/mascots/progress";
import type { TrainingInsights } from "@/shared/training/training-insights";
import { MetricHero } from "@/shared/ui/charts/metric-hero";
import { progressStage } from "@/shared/ui/charts/use-circular-progress";
import { MuscleSetsList, setsEncouragement } from "@/shared/ui/training/muscle-sets-list";

interface WorkoutStatsPanelProps {
  data: WorkoutStatsData;
  children?: React.ReactNode;
}

function currentWeek(training: TrainingInsights) {
  return training.status === "ready" ? training.weeks.at(-1) : undefined;
}

export function WorkoutMetricHero({ data }: { data: WorkoutStatsData }) {
  const t = useTranslations("workout");

  if (data.error) {
    return null;
  }

  const { adherence } = data;
  const stage = progressStage(adherence.completed, adherence.scheduled);
  const week = currentWeek(data.training);

  return (
    <MetricHero
      ariaLabel={t("stats.heroAriaLabel", {
        scheduled: adherence.scheduled,
        completed: adherence.completed,
      })}
      artworkSrc={progressMascots.workout[stage]}
      dateLabel={data.dateLabel}
      max={adherence.scheduled}
      stats={[
        { Icon: Check, label: t("stats.completed"), value: String(adherence.completed) },
        {
          Icon: Timer,
          label: t("stats.trained"),
          value: week ? t("stats.minutesShort", { minutes: week.minutes }) : "—",
        },
        { Icon: Layers, label: t("stats.sets"), value: week ? String(week.sets) : "—" },
      ]}
      tone="action"
      unit={
        adherence.scheduled === 1 ? t("stats.sessionUnitSingular") : t("stats.sessionUnitPlural")
      }
      value={adherence.completed}
      valueText={String(adherence.scheduled)}
    />
  );
}

export function WeeklyMusclesSection({ data }: { data: WorkoutStatsData }) {
  const t = useTranslations("workout");

  if (data.error || data.training.status !== "ready") {
    return null;
  }
  const { setRange } = data.training;
  const muscles = currentWeek(data.training)?.muscles ?? [];

  return (
    <section className="content-section">
      <div className="content-section__header">
        <h2>{t("stats.weeklyMusclesTitle")}</h2>
        <p>{t("stats.weeklyMusclesSubtitle", { min: setRange.min, max: setRange.max })}</p>
      </div>
      <p className="mb-3 text-xs font-medium text-neutral-600">
        {setsEncouragement(muscles, setRange)}
      </p>
      <MuscleSetsList muscles={muscles} range={setRange} />
      <Link
        href="/progress"
        className="mt-3 inline-block text-xs font-semibold text-[var(--color-action)] hover:underline"
      >
        {t("stats.progressLink")}
      </Link>
    </section>
  );
}

export function WorkoutStatsPanel({ data, children }: WorkoutStatsPanelProps) {
  if (data.error) {
    return children ? <>{children}</> : null;
  }

  return (
    <>
      {/* The headline is the week's planned total; the strip below breaks it down. */}
      <WorkoutMetricHero data={data} />

      {children}

      <WeeklyMusclesSection data={data} />
    </>
  );
}
