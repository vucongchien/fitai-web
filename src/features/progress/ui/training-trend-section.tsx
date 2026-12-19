"use client";

import { useLocale, useTranslations } from "next-intl";
import { useId, useState } from "react";

import {
  type ExerciseStrengthSummary,
  type SetRange,
  setsForMuscle,
  trainedMuscles,
  type TrainingWeekSummary,
} from "@/shared/training/training-insights";
import { signedDelta } from "@/shared/ui/charts/signed-delta";
import { TrendLineChart } from "@/shared/ui/charts/trend-line-chart";
import { CompactSelect } from "@/shared/ui/compact-select";
import { MuscleSetsList, setsEncouragement } from "@/shared/ui/training/muscle-sets-list";

interface TrainingTrendSectionProps {
  weeks: readonly TrainingWeekSummary[];
  strength: readonly ExerciseStrengthSummary[];
  setRange: SetRange;
  exerciseDetailsUnavailable: boolean;
}

type TrainingMetric = "muscles" | "sets" | "strength";

const ALL_MUSCLES = "all";

export function TrainingTrendSection({
  weeks,
  strength,
  setRange,
  exerciseDetailsUnavailable,
}: TrainingTrendSectionProps) {
  const t = useTranslations("profile.progress.training");
  const locale = useLocale();
  const hintId = useId();
  const [metric, setMetric] = useState<TrainingMetric>("muscles");
  const [selectedMuscle, setSelectedMuscle] = useState(ALL_MUSCLES);
  const [selectedExerciseId, setSelectedExerciseId] = useState(strength[0]?.exerciseId ?? "");

  const allTabs = [
    { id: "muscles", label: t("tabMuscles"), title: t("musclesTitle") },
    { id: "sets", label: t("tabSets"), title: t("setsTitle", { count: weeks.length }) },
    { id: "strength", label: t("tabStrength"), title: t("strengthTitle") },
  ] as const;
  const activeTab = allTabs.find((tab) => tab.id === metric) ?? allTabs[0]!;
  const thisWeek = weeks.at(-1)?.muscles ?? [];
  const muscleFilter = selectedMuscle === ALL_MUSCLES ? null : selectedMuscle;
  const weeklySets = weeks.map((week) => setsForMuscle(week, muscleFilter));
  const exercise = strength.find((trend) => trend.exerciseId === selectedExerciseId) ?? strength[0];

  return (
    <section
      aria-label={t("sectionAria")}
      className="rounded-2xl border border-neutral-200 bg-white p-4 sm:p-5 space-y-4"
    >
      <h2 className="font-display text-base sm:text-lg font-bold text-[var(--color-text)]">
        {t("title")}
      </h2>
      <div
        className="flex items-center gap-1 rounded-xl bg-neutral-100 p-1 w-fit max-w-full"
        role="tablist"
        aria-describedby={hintId}
      >
        {allTabs.map((tab) => (
          <button
            key={tab.id}
            type="button"
            role="tab"
            aria-selected={metric === tab.id}
            onClick={() => setMetric(tab.id)}
            className={`px-3 py-1 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
              metric === tab.id
                ? "bg-white text-[var(--color-text)] shadow-xs"
                : "text-neutral-500 hover:text-neutral-800"
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      <h3 id={hintId} className="text-sm font-bold text-[var(--color-text)]">
        {activeTab.title}
      </h3>

      {metric === "muscles" ? (
        <div className="space-y-3">
          <p className="text-xs font-medium text-neutral-700">
            {setsEncouragement(thisWeek, setRange)}
          </p>
          {exerciseDetailsUnavailable ? (
            <p className="text-[11px] text-neutral-500">{t("partial")}</p>
          ) : null}
          <MuscleSetsList muscles={thisWeek} range={setRange} />
        </div>
      ) : null}

      {metric === "sets" ? (
        <>
          <CompactSelect
            label={t("muscle")}
            value={selectedMuscle}
            options={[
              { value: ALL_MUSCLES, label: t("allMuscles") },
              ...trainedMuscles(weeks).map((muscle) => ({
                value: muscle.muscle,
                label: muscle.label,
              })),
            ]}
            onChange={setSelectedMuscle}
          />
          <TrendLineChart
            ariaLabel={muscleFilter ? t("selectedMuscleAria") : t("setsAria")}
            locale={locale}
            seriesLabel={t("logged")}
            emptyMessage={t("emptySets")}
            points={weeks.map((week, index) => {
              const sets = weeklySets[index] ?? 0;
              const previous = index > 0 ? (weeklySets[index - 1] ?? 0) : null;
              const rows = [
                { label: t("sets"), value: String(sets) },
                ...(previous === null
                  ? []
                  : [{ label: t("versusWeek"), value: signedDelta(sets - previous, "", locale) }]),
                ...(muscleFilter
                  ? [
                      {
                        label: t("growthRange"),
                        value:
                          sets < setRange.min
                            ? t("setsShort", { count: setRange.min - sets })
                            : sets > setRange.max
                              ? t("setsOver", { count: sets - setRange.max })
                              : t("inRange"),
                      },
                    ]
                  : [
                      { label: t("sessions"), value: String(week.sessions) },
                      { label: t("duration"), value: t("minutes", { count: week.minutes }) },
                    ]),
              ];
              return {
                label: week.label,
                value: sets > 0 ? sets : null,
                tooltip: { title: t("weekOf", { label: week.label }), rows },
              };
            })}
            reference={
              muscleFilter ? { label: t("growthRangeFrom"), value: setRange.min } : undefined
            }
            yLabel={t("setsUnit")}
          />
        </>
      ) : null}

      {metric === "strength" ? (
        exercise ? (
          <>
            <CompactSelect
              label={t("exercise")}
              value={exercise.exerciseId}
              options={strength.map((trend) => ({ value: trend.exerciseId, label: trend.name }))}
              onChange={setSelectedExerciseId}
            />
            <TrendLineChart
              ariaLabel={t("strengthAria", { exercise: exercise.name })}
              locale={locale}
              points={weeks.map((week) => {
                const index = exercise.points.findIndex(
                  (point) => point.weekStart === week.weekStart,
                );
                const point = exercise.points[index];
                const before = index > 0 ? exercise.points[index - 1] : undefined;
                return {
                  label: week.label,
                  value: point?.oneRepMaxKg ?? null,
                  tooltip: point
                    ? {
                        title: t("weekOf", { label: week.label }),
                        rows: [
                          { label: t("estimated"), value: `${point.oneRepMaxKg} kg` },
                          ...(before
                            ? [
                                {
                                  label: t("versusDate", { label: before.label }),
                                  value: signedDelta(
                                    point.oneRepMaxKg - before.oneRepMaxKg,
                                    " kg",
                                    locale,
                                  ),
                                },
                              ]
                            : []),
                        ],
                      }
                    : undefined,
                };
              })}
              yLabel="kg"
            />
          </>
        ) : (
          <p className="text-xs text-neutral-500">{t("emptyStrength")}</p>
        )
      ) : null}
    </section>
  );
}
