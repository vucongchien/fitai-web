import { Check, Layers, Timer } from "lucide-react";
import Link from "next/link";

import type { WorkoutStatsData } from "@/features/workout-stats/model/workout-stats.types";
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
  if (data.error) {
    return null;
  }

  const { adherence } = data;
  const stage = progressStage(adherence.completed, adherence.scheduled);
  const week = currentWeek(data.training);

  return (
    <MetricHero
      ariaLabel={`${adherence.scheduled} sessions planned this week, ${adherence.completed} completed`}
      artworkSrc={`/images/progress-mascot/workout-${stage}.webp`}
      dateLabel={data.dateLabel}
      max={adherence.scheduled}
      stats={[
        { Icon: Check, label: "Completed", value: String(adherence.completed) },
        { Icon: Timer, label: "Trained", value: week ? `${week.minutes} min` : "—" },
        { Icon: Layers, label: "Sets", value: week ? String(week.sets) : "—" },
      ]}
      tone="action"
      unit={adherence.scheduled === 1 ? "session" : "sessions"}
      value={adherence.completed}
      valueText={String(adherence.scheduled)}
    />
  );
}

export function WeeklyMusclesSection({ data }: { data: WorkoutStatsData }) {
  if (data.error || data.training.status !== "ready") {
    return null;
  }
  const { setRange } = data.training;
  const muscles = currentWeek(data.training)?.muscles ?? [];

  return (
    <section className="content-section">
      <div className="content-section__header">
        <h2>Muscles this week</h2>
        <p>
          Hard sets per muscle · aim for {setRange.min}–{setRange.max}
        </p>
      </div>
      <p className="mb-3 text-xs font-medium text-neutral-600">
        {setsEncouragement(muscles, setRange)}
      </p>
      <MuscleSetsList muscles={muscles} range={setRange} />
      <Link
        href="/progress"
        className="mt-3 inline-block text-xs font-semibold text-[var(--color-action)] hover:underline"
      >
        See 12-week progress →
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
