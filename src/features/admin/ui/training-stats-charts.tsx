"use client";

import { barY, defineChart, dot, lineY } from "@tanstack/charts";
import { scaleBand } from "@tanstack/charts-scales/band";
import { scaleLinear } from "@tanstack/charts-scales/linear";
import { Chart } from "@tanstack/react-charts";
import { useLocale, useTranslations } from "next-intl";

import {
  getTrainingCompletionRate,
  getTrainingSessionTotals,
} from "@/features/admin/model/training-stats";
import type { TrainingDayStats } from "@/shared/api/gen/contracts/core/workout_execution/v1/message/workout_execution_messages_pb";

export function TrainingStatsCharts({
  days,
  selectedDate,
}: {
  days: readonly TrainingDayStats[];
  selectedDate: string | undefined;
}) {
  const t = useTranslations("adminTraining");
  const locale = useLocale();
  const dates = new Intl.DateTimeFormat(locale, {
    day: "numeric",
    month: "short",
    timeZone: "UTC",
  });
  const percentages = new Intl.NumberFormat(locale, { style: "percent" });
  const values = days.map((day) => ({
    date: day.date,
    rate: getTrainingCompletionRate(day),
    volume: Number(getTrainingSessionTotals([day]).total),
  }));
  const measured = values.filter((day) => day.rate !== null);
  const categories = values.map((day) => day.date);
  // Weekly labels from the latest day keep long localized dates from colliding.
  const labelEvery = categories.length > 7 ? 7 : 1;
  const tickDates = categories.filter(
    (_, index) => (categories.length - 1 - index) % labelEvery === 0,
  );
  const xScale = () => scaleBand<string>().domain(categories).padding(0.38);
  const theme = {
    foreground: "var(--color-text)",
    muted: "var(--color-text-muted)",
    grid: "var(--color-border)",
  };
  const step = Math.ceil(Math.max(1, ...values.map((day) => day.volume)) / 3);
  const completion = defineChart({
    margin: { left: 46, right: 14, top: 14, bottom: 12 },
    theme,
    x: { scale: xScale, axis: false },
    y: {
      scale: scaleLinear().domain([0, 1]),
      grid: true,
      axis: {
        ticks: {
          values: [0, 0.25, 0.5, 0.75, 1],
          format: (value) => percentages.format(Number(value)),
        },
      },
    },
    marks: [
      lineY(values, { x: "date", y: "rate", stroke: "var(--color-action)", strokeWidth: 2.5 }),
      dot(measured, { x: "date", y: "rate", fill: "var(--color-action)", r: 3 }),
    ],
  });
  const volume = defineChart({
    margin: { left: 46, right: 14, top: 10, bottom: 28 },
    theme,
    x: {
      scale: xScale,
      axis: {
        ticks: {
          values: tickDates,
          format: (value) => dates.format(new Date(`${value}T00:00:00Z`)),
        },
        tickLabels: { thin: { priority: "ends" } },
      },
    },
    y: {
      scale: scaleLinear().domain([0, step * 3]),
      grid: true,
      axis: { ticks: { values: [0, step, step * 2, step * 3] } },
    },
    marks: [
      barY(values, {
        x: "date",
        y: "volume",
        fill: (day) =>
          day.date === selectedDate ? "var(--color-action)" : "var(--color-border-strong)",
      }),
    ],
  });

  return (
    <div className="space-y-2">
      {measured.length > 0 ? (
        <div className="chart-frame h-[192px]">
          <Chart ariaLabel={t("completionChart")} definition={completion} height={192} />
        </div>
      ) : (
        <p className="rounded-[var(--radius-input)] bg-[var(--color-surface-subtle)] p-4 text-sm text-[var(--color-text-muted)]">
          {t("noFinalized")}
        </p>
      )}
      <figure>
        <figcaption className="text-xs font-semibold text-[var(--color-text-muted)]">
          {t("volumeChart")}
        </figcaption>
        <div className="chart-frame h-[106px]">
          <Chart ariaLabel={t("volumeChart")} definition={volume} height={106} />
        </div>
      </figure>
    </div>
  );
}
