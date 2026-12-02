import { Beef, Droplet, Salad, Wheat } from "lucide-react";
import { createTranslator, type AbstractIntlMessages } from "next-intl";

import { WEEK_DAYS } from "@/features/nutrition/model/nutrition-page.mapper";
import type { NutritionPageData } from "@/features/nutrition/model/nutrition-page.types";
import { MealTimeline } from "@/features/nutrition/ui/meal-timeline";
import { TodayMenuStatus } from "@/features/nutrition/ui/today-menu-status";
import type { AppLocale } from "@/shared/i18n/config";
import { MetricHero } from "@/shared/ui/charts/metric-hero";
import { TrendLineChart } from "@/shared/ui/charts/trend-line-chart";

interface NutritionViewProps {
  data: NutritionPageData;
  locale: AppLocale;
  messages: AbstractIntlMessages;
}

const MACRO_ICONS = [Beef, Wheat, Droplet] as const;

type TranslatorFn = (key: string, values?: Record<string, string | number>) => string;

export function NutritionView({ data, locale, messages }: NutritionViewProps) {
  const t = createTranslator({
    locale,
    messages: messages as AbstractIntlMessages,
    namespace: "nutrition",
  }) as TranslatorFn;
  const todayCalories = data.todayStats?.calories ?? 0;
  const numberLocale = locale === "vi" ? "vi-VN" : "en-US";

  const translateMacroLabel = (label: string) => {
    const normalized = label.toLowerCase();
    if (normalized === "protein") return t("macros.protein");
    if (normalized === "carbs") return t("macros.carbs");
    if (normalized === "fat") return t("macros.fat");
    return label;
  };

  return (
    <>
      <MetricHero
        Icon={Salad}
        ariaLabel={t("hero.ariaLabel", {
          consumed: todayCalories,
          target: data.caloriesTargetPerDay,
        })}
        dateLabel={data.dateLabel}
        max={data.caloriesTargetPerDay}
        note={t("hero.targetNote", {
          target: data.caloriesTargetPerDay.toLocaleString(numberLocale),
        })}
        stats={data.macros.map((macro, index) => ({
          Icon: MACRO_ICONS[index] ?? Beef,
          label: t("macros.perDay", { label: translateMacroLabel(macro.label) }),
          value: `${macro.gramsPerDay.toLocaleString(numberLocale)} g`,
        }))}
        tone="recovery"
        unit="kcal"
        value={todayCalories}
        valueText={todayCalories === 0 ? "0" : todayCalories.toLocaleString(numberLocale)}
      />
      <section className="content-section">
        <div className="content-section__header">
          <h2>{t("todayMeals.title")}</h2>
          <p>{t("todayMeals.subtitle")}</p>
        </div>
        {data.menuState && data.menuState !== "ready" ? (
          <TodayMenuStatus missingFields={data.missingFields ?? []} state={data.menuState} />
        ) : null}
        <MealTimeline locale={locale} messages={messages} slots={data.slots} />
      </section>

      <section className="content-section">
        <div className="content-section__header">
          <h2>{t("trend.title")}</h2>
          <p>{t("trend.loggedDays", { days: data.daysLogged, total: WEEK_DAYS })}</p>
        </div>
        <TrendLineChart
          ariaLabel={t("trend.ariaLabel")}
          emptyMessage={t("trend.emptyMessage")}
          locale={locale}
          points={data.calorieSeries.map((day) => ({
            label: day.key.slice(5),
            value: day.calories,
          }))}
          reference={{ label: t("trend.targetLabel"), value: data.caloriesTargetPerDay }}
          tone="recovery"
          yLabel="kcal"
        />
      </section>
    </>
  );
}
