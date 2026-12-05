import { Beef, Droplet, Wheat } from "lucide-react";

import { WEEK_DAYS } from "@/features/nutrition/model/nutrition-page.mapper";
import type { NutritionPageData } from "@/features/nutrition/model/nutrition-page.types";
import { MealTimeline } from "@/features/nutrition/ui/meal-timeline";
import { TodayMenuStatus } from "@/features/nutrition/ui/today-menu-status";
import { weekdayLabel } from "@/shared/calendar/day-key";
import { MetricHero } from "@/shared/ui/charts/metric-hero";
import { signedDelta } from "@/shared/ui/charts/signed-delta";
import { TrendLineChart } from "@/shared/ui/charts/trend-line-chart";
import { progressStage } from "@/shared/ui/charts/use-circular-progress";

interface NutritionViewProps {
  data: NutritionPageData;
}

const MACRO_ICONS = [Beef, Wheat, Droplet] as const;

export function NutritionView({ data }: NutritionViewProps) {
  const todayCalories = data.todayStats?.calories ?? 0;
  const target = data.caloriesTargetPerDay;
  const hasTarget = target > 0;
  const stage = progressStage(todayCalories, target);

  return (
    <>
      <MetricHero
        ariaLabel={
          hasTarget
            ? `Consumed ${todayCalories} kcal today against a ${target} kcal daily target`
            : `Consumed ${todayCalories} kcal today`
        }
        artworkSrc={`/images/progress-mascot/nutrition-${stage}.webp`}
        dateLabel={data.dateLabel}
        max={target}
        note={
          hasTarget
            ? `Target ${target.toLocaleString("en-US")} kcal / day`
            : "No daily calorie target set"
        }
        stats={data.macros.map((macro, index) => ({
          Icon: MACRO_ICONS[index] ?? Beef,
          label: `${macro.label} / day`,
          value: `${macro.gramsPerDay.toLocaleString("en-US")} g`,
        }))}
        tone="recovery"
        unit="kcal"
        value={todayCalories}
        valueText={todayCalories === 0 ? "0" : todayCalories.toLocaleString("en-US")}
      />
      <section className="content-section">
        <div className="content-section__header">
          <h2>Today&rsquo;s Meals</h2>
          <p>Scheduled menu options and logged meals</p>
        </div>
        {data.menuState && data.menuState !== "ready" ? (
          <TodayMenuStatus missingFields={data.missingFields ?? []} state={data.menuState} />
        ) : null}
        <MealTimeline slots={data.slots} />
      </section>

      <section className="content-section">
        <div className="content-section__header">
          <h2>7-Day Calorie Trend</h2>
          <p>
            Logged <span className="data-value">{data.daysLogged}</span> of the last {WEEK_DAYS}{" "}
            days
          </p>
        </div>
        <TrendLineChart
          ariaLabel="Calories logged each day this week against the daily target"
          emptyMessage="No meals logged this week."
          points={data.calorieSeries.map((day) => ({
            label: day.key.slice(5),
            value: day.calories,
            tooltip:
              day.calories === null
                ? undefined
                : {
                    title: `${weekdayLabel(day.key)} ${day.key.slice(5)}`,
                    rows: [
                      { label: "Calories", value: `${day.calories.toLocaleString("en-US")} kcal` },
                      {
                        label: "Target",
                        value: `${data.caloriesTargetPerDay.toLocaleString("en-US")} kcal`,
                      },
                      {
                        label: "vs target",
                        value: signedDelta(day.calories - data.caloriesTargetPerDay, " kcal"),
                      },
                    ],
                  },
          }))}
          reference={{ label: "Target", value: data.caloriesTargetPerDay }}
          tone="recovery"
          yLabel="kcal"
        />
      </section>
    </>
  );
}
