"use client";

import { Check, Dumbbell, Timer, Weight } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";

import { formatVolume } from "@/features/workout-stats/model/workout-stats.mapper";
import type { WorkoutStatsData } from "@/features/workout-stats/model/workout-stats.types";
import type { AppLocale } from "@/shared/i18n/config";
import { MetricHero } from "@/shared/ui/charts/metric-hero";
import { VolumeBarChart } from "@/shared/ui/charts/volume-bar-chart";

interface WorkoutStatsPanelProps {
  data: WorkoutStatsData;
  children?: React.ReactNode;
}

export function WorkoutMetricHero({ data }: { data: WorkoutStatsData }) {
  const t = useTranslations("workout");
  const locale = useLocale() as AppLocale;

  if (data.error) {
    return null;
  }

  const { adherence } = data;

  return (
    <MetricHero
      ariaLabel={t("stats.heroAriaLabel", {
        scheduled: adherence.scheduled,
        completed: adherence.completed,
      })}
      dateLabel={data.dateLabel}
      Icon={Dumbbell}
      max={adherence.scheduled}
      stats={[
        { Icon: Check, label: t("stats.completed"), value: String(adherence.completed) },
        {
          Icon: Timer,
          label: t("stats.trainedToday"),
          value:
            data.minutesToday === 0
              ? "—"
              : t("stats.minutesShort", { minutes: data.minutesToday }),
        },
        { Icon: Weight, label: t("stats.volume"), value: formatVolume(data.volumeKg, locale) },
      ]}
      tone="action"
      unit={
        adherence.scheduled === 1
          ? t("stats.sessionUnitSingular")
          : t("stats.sessionUnitPlural")
      }
      value={adherence.completed}
      valueText={String(adherence.scheduled)}
    />
  );
}

export function TrainingVolumeSection({ data }: { data: WorkoutStatsData }) {
  const t = useTranslations("workout");

  if (data.error) {
    return null;
  }

  return (
    <section className="content-section">
      <div className="content-section__header">
        <h2>{t("stats.trainingVolumeTitle")}</h2>
        <p>{t("stats.trainingVolumeSubtitle")}</p>
      </div>
      <VolumeBarChart
        ariaLabel={t("stats.volumeChartAriaLabel")}
        bars={data.volumeTrend}
        emptyMessage={t("stats.volumeEmptyMessage")}
      />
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

      <TrainingVolumeSection data={data} />
    </>
  );
}
