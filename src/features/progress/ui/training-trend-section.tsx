"use client";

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

function tabs(weekCount: number): readonly { id: TrainingMetric; label: string; title: string }[] {
  return [
    { id: "muscles", label: "This week", title: "Sets per muscle this week" },
    { id: "sets", label: "Sets / week", title: `Sets per week · last ${weekCount} weeks` },
    { id: "strength", label: "Strength (1RM)", title: "Estimated 1-rep max per week" },
  ];
}

export function TrainingTrendSection({
  weeks,
  strength,
  setRange,
  exerciseDetailsUnavailable,
}: TrainingTrendSectionProps) {
  const hintId = useId();
  const [metric, setMetric] = useState<TrainingMetric>("muscles");
  const [selectedMuscle, setSelectedMuscle] = useState(ALL_MUSCLES);
  const [selectedExerciseId, setSelectedExerciseId] = useState(strength[0]?.exerciseId ?? "");

  const allTabs = tabs(weeks.length);
  const activeTab = allTabs.find((tab) => tab.id === metric) ?? allTabs[0]!;
  const thisWeek = weeks.at(-1)?.muscles ?? [];
  const muscleFilter = selectedMuscle === ALL_MUSCLES ? null : selectedMuscle;
  const weeklySets = weeks.map((week) => setsForMuscle(week, muscleFilter));
  const exercise = strength.find((trend) => trend.exerciseId === selectedExerciseId) ?? strength[0];

  return (
    <section
      aria-label="Training progress"
      className="rounded-2xl border border-neutral-200 bg-white p-4 sm:p-5 space-y-4"
    >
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
            <p className="text-[11px] text-neutral-500">
              Some exercise details could not be loaded, so their sets are grouped under Other.
            </p>
          ) : null}
          <MuscleSetsList muscles={thisWeek} range={setRange} />
        </div>
      ) : null}

      {metric === "sets" ? (
        <>
          <CompactSelect
            label="Muscle"
            value={selectedMuscle}
            options={[
              { value: ALL_MUSCLES, label: "All muscles" },
              ...trainedMuscles(weeks).map((muscle) => ({
                value: muscle.muscle,
                label: muscle.label,
              })),
            ]}
            onChange={setSelectedMuscle}
          />
          <TrendLineChart
            ariaLabel={`Sets logged each week${muscleFilter ? " for the selected muscle" : ""}`}
            emptyMessage="No sets logged in these weeks yet."
            points={weeks.map((week, index) => {
              const sets = weeklySets[index] ?? 0;
              const previous = index > 0 ? (weeklySets[index - 1] ?? 0) : null;
              const rows = [
                { label: "Sets", value: String(sets) },
                ...(previous === null
                  ? []
                  : [{ label: "vs week before", value: signedDelta(sets - previous) }]),
                ...(muscleFilter
                  ? [
                      {
                        label: "Growth range",
                        value:
                          sets < setRange.min
                            ? `${setRange.min - sets} sets short`
                            : sets > setRange.max
                              ? `${sets - setRange.max} over`
                              : "In range",
                      },
                    ]
                  : [
                      { label: "Sessions", value: String(week.sessions) },
                      { label: "Training time", value: `${week.minutes} min` },
                    ]),
              ];
              return {
                label: week.label,
                value: sets > 0 ? sets : null,
                tooltip: { title: `Week of ${week.label}`, rows },
              };
            })}
            reference={
              muscleFilter ? { label: "Growth range from", value: setRange.min } : undefined
            }
            yLabel="sets"
          />
        </>
      ) : null}

      {metric === "strength" ? (
        exercise ? (
          <>
            <CompactSelect
              label="Exercise"
              value={exercise.exerciseId}
              options={strength.map((trend) => ({ value: trend.exerciseId, label: trend.name }))}
              onChange={setSelectedExerciseId}
            />
            <TrendLineChart
              ariaLabel={`Estimated 1-rep max for ${exercise.name}`}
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
                        title: `Week of ${week.label}`,
                        rows: [
                          { label: "Estimated 1RM", value: `${point.oneRepMaxKg} kg` },
                          ...(before
                            ? [
                                {
                                  label: `vs ${before.label}`,
                                  value: signedDelta(point.oneRepMaxKg - before.oneRepMaxKg, " kg"),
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
          <p className="text-xs text-neutral-500">
            Log weighted sets to see how your strength grows week by week.
          </p>
        )
      ) : null}
    </section>
  );
}
