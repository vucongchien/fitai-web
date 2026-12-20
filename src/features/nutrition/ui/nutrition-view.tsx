import { Beef, Droplet, Wheat } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";

import { WEEK_DAYS } from "@/features/nutrition/model/nutrition-page.mapper";
import type { NutritionPageData } from "@/features/nutrition/model/nutrition-page.types";
import { MealTimeline } from "@/features/nutrition/ui/meal-timeline";
import { TodayMenuStatus } from "@/features/nutrition/ui/today-menu-status";
import { weekdayLabel } from "@/shared/calendar/day-key";
import { progressMascots } from "@/shared/mascots/progress";
import { MetricHero } from "@/shared/ui/charts/metric-hero";
import { signedDelta } from "@/shared/ui/charts/signed-delta";
import { TrendLineChart } from "@/shared/ui/charts/trend-line-chart";
import { progressStage } from "@/shared/ui/charts/use-circular-progress";

interface NutritionViewProps {
  data: NutritionPageData;
}

const MACRO_ICONS = [Beef, Wheat, Droplet] as const;

export function NutritionView({ data }: NutritionViewProps) {
  const t = useTranslations("nutrition");
  const locale = useLocale();
  const todayCalories = data.todayStats?.calories ?? 0;
  const target = data.caloriesTargetPerDay;
  const hasTarget = target > 0;
  const stage = progressStage(todayCalories, target);

  return (
    <>
      <MetricHero
        ariaLabel={
          hasTarget
            ? t("overview.calorieHeroTarget", { current: todayCalories, target })
            : t("overview.calorieHero", { current: todayCalories })
        }
        artworkSrc={progressMascots.nutrition[stage]}
        dateLabel={data.dateLabel}
        max={target}
        note={
          hasTarget
            ? t("overview.targetPerDay", { target: target.toLocaleString(locale) })
            : t("overview.noTarget")
        }
        stats={data.macros.map((macro, index) => ({
          Icon: MACRO_ICONS[index] ?? Beef,
          label: t("overview.macroPerDay", { macro: macro.label }),
          value: `${macro.gramsPerDay.toLocaleString(locale)} g`,
        }))}
        tone="recovery"
        unit="kcal"
        value={todayCalories}
        valueText={todayCalories === 0 ? "0" : todayCalories.toLocaleString(locale)}
      />
      <section className="content-section">
        <div className="content-section__header">
          <h2>{t("overview.todayMeals")}</h2>
          <p>{t("overview.todayMealsDescription")}</p>
        </div>
        {data.menuState && data.menuState !== "ready" ? (
          <TodayMenuStatus missingFields={data.missingFields ?? []} state={data.menuState} />
        ) : null}
        <MealTimeline slots={data.slots} />
      </section>

      <section className="content-section">
        <div className="content-section__header">
          <h2>{t("overview.trendTitle")}</h2>
          <p>
            {t.rich("overview.trendDescription", {
              count: data.daysLogged,
              days: WEEK_DAYS,
              countLabel: (chunks) => <span className="data-value">{chunks}</span>,
            })}
          </p>
        </div>
        <TrendLineChart
          ariaLabel={t("overview.trendAria")}
          emptyMessage={t("overview.trendEmpty")}
          seriesLabel={t("overview.logged")}
          locale={locale}
          points={data.calorieSeries.map((day) => ({
            label: day.key.slice(5),
            value: day.calories,
            tooltip:
              day.calories === null
                ? undefined
                : {
                    title: `${weekdayLabel(day.key)} ${day.key.slice(5)}`,
                    rows: [
                      {
                        label: t("macros.calories"),
                        value: `${day.calories.toLocaleString(locale)} kcal`,
                      },
                      ...(hasTarget
                        ? [
                            {
                              label: t("overview.target"),
                              value: `${target.toLocaleString(locale)} kcal`,
                            },
                            {
                              label: t("overview.versusTarget"),
                              value: signedDelta(day.calories - target, " kcal", locale),
                            },
                          ]
                        : []),
                    ],
                  },
          }))}
          reference={hasTarget ? { label: t("overview.target"), value: target } : undefined}
          tone="recovery"
          yLabel="kcal"
        />
      </section>
    </>
  );
}
