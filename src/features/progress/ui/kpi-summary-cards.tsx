"use client";

import { Activity, Flame, Scale, TrendingDown, TrendingUp, Utensils } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import Link from "next/link";

import { type AppLocale, LOCALE_METADATA } from "@/shared/i18n/config";

import { formatVolumeKg } from "../model/progress-aggregator";
import type { BodyMetricEntry, ProgressNutritionSummary } from "../model/types";

interface KpiSummaryCardsProps {
  currentWeightKg: number;
  targetWeightKg: number;
  currentBodyFatPercent: number;
  targetBodyFatPercent: number;
  streakDays: number;
  totalWorkouts: number;
  totalVolumeKg: number;
  adherencePercentage: number;
  entries: readonly BodyMetricEntry[];
  nutrition?: ProgressNutritionSummary;
}

function computeDelta(entries: readonly BodyMetricEntry[], key: "weightKg" | "bodyFatPercent") {
  const valid = entries.filter((e) => e[key] > 0);
  if (valid.length < 2) {
    return null;
  }
  const first = valid[0][key];
  const last = valid[valid.length - 1][key];
  return Math.round((last - first) * 10) / 10;
}

export function KpiSummaryCards({
  currentWeightKg,
  targetWeightKg,
  currentBodyFatPercent,
  targetBodyFatPercent,
  streakDays,
  totalWorkouts,
  totalVolumeKg,
  adherencePercentage,
  entries,
  nutrition,
}: KpiSummaryCardsProps) {
  const t = useTranslations("profile.progress.kpi");
  const locale = useLocale() as AppLocale;
  const bcp47 = LOCALE_METADATA[locale]?.bcp47 ?? "en-US";
  const weightDelta = computeDelta(entries, "weightKg");
  const bfDelta = computeDelta(entries, "bodyFatPercent");

  return (
    <section aria-label={t("sectionAria")} className="grid grid-cols-2 auto-rows-fr gap-3">
      {/* Weight Card */}
      <div className="h-full min-w-0 rounded-2xl border border-neutral-200 bg-white p-3.5 sm:p-4 flex flex-col justify-between">
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs font-semibold text-neutral-500 truncate">
            {t("currentWeight")}
          </span>
          <Scale aria-hidden="true" className="shrink-0 text-[var(--color-action)]" size={16} />
        </div>
        <div className="mt-2 flex items-baseline gap-1.5">
          <strong className="font-display text-xl sm:text-2xl font-bold text-[var(--color-text)] tabular-nums">
            {currentWeightKg > 0 ? `${currentWeightKg}` : "—"}
          </strong>
          {currentWeightKg > 0 && <span className="text-xs font-medium text-neutral-500">kg</span>}
        </div>
        <div className="mt-1.5 flex items-center gap-1.5 text-[11px] text-neutral-500">
          {weightDelta !== null && Math.abs(weightDelta) >= 0.1 ? (
            <span
              className={`inline-flex items-center gap-0.5 font-semibold ${
                weightDelta < 0
                  ? "text-[var(--color-recovery-strong)]"
                  : "text-[var(--color-effort-ink)]"
              }`}
            >
              {weightDelta < 0 ? <TrendingDown size={12} /> : <TrendingUp size={12} />}
              {weightDelta > 0 ? `+${weightDelta}` : weightDelta} kg
            </span>
          ) : null}
          {targetWeightKg > 0 ? (
            <span>{t("goalKg", { value: targetWeightKg })}</span>
          ) : (
            <span>{t("logCheckIn")}</span>
          )}
        </div>
      </div>

      {/* Body Fat Card */}
      <div className="h-full min-w-0 rounded-2xl border border-neutral-200 bg-white p-3.5 sm:p-4 flex flex-col justify-between">
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs font-semibold text-neutral-500 truncate">{t("bodyFat")}</span>
          <Activity aria-hidden="true" className="shrink-0 text-[var(--color-effort)]" size={16} />
        </div>
        <div className="mt-2 flex items-baseline gap-1.5">
          <strong className="font-display text-xl sm:text-2xl font-bold text-[var(--color-text)] tabular-nums">
            {currentBodyFatPercent > 0 ? `${currentBodyFatPercent}` : "—"}
          </strong>
          {currentBodyFatPercent > 0 && (
            <span className="text-xs font-medium text-neutral-500">%</span>
          )}
        </div>
        <div className="mt-1.5 flex items-center gap-1.5 text-[11px] text-neutral-500">
          {bfDelta !== null && Math.abs(bfDelta) >= 0.1 ? (
            <span
              className={`inline-flex items-center gap-0.5 font-semibold ${
                bfDelta < 0
                  ? "text-[var(--color-recovery-strong)]"
                  : "text-[var(--color-effort-ink)]"
              }`}
            >
              {bfDelta < 0 ? <TrendingDown size={12} /> : <TrendingUp size={12} />}
              {bfDelta > 0 ? `+${bfDelta}` : bfDelta}%
            </span>
          ) : null}
          {targetBodyFatPercent > 0 ? (
            <span>{t("goalPercent", { value: targetBodyFatPercent })}</span>
          ) : (
            <span>{t("optionalMetric")}</span>
          )}
        </div>
      </div>

      {/* Active Streak Card */}
      <div className="h-full min-w-0 rounded-2xl border border-neutral-200 bg-white p-3.5 sm:p-4 flex flex-col justify-between">
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs font-semibold text-neutral-500 truncate">
            {t("activeStreak")}
          </span>
          <Flame aria-hidden="true" className="shrink-0 text-[var(--color-effort)]" size={16} />
        </div>
        <div className="mt-2 flex items-baseline gap-1.5">
          <strong className="font-display text-xl sm:text-2xl font-bold text-[var(--color-text)] tabular-nums">
            {streakDays}
          </strong>
          <span className="text-xs font-medium text-neutral-500">
            {streakDays === 1 ? t("daySingular") : t("dayPlural")}
          </span>
        </div>
        <p className="mt-1.5 text-[11px] text-neutral-500">
          {totalWorkouts === 1
            ? t("workoutsCompletedOne", { count: totalWorkouts })
            : t("workoutsCompletedMany", { count: totalWorkouts })}
        </p>
      </div>

      {/* Volume & Adherence Card */}
      <div className="h-full min-w-0 rounded-2xl border border-neutral-200 bg-white p-3.5 sm:p-4 flex flex-col justify-between">
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs font-semibold text-neutral-500 truncate">
            {t("totalVolume")}
          </span>
          <span className="shrink-0 whitespace-nowrap rounded-full bg-[var(--color-recovery-soft)] px-2 py-0.5 text-[10px] font-bold text-[var(--color-recovery-ink)]">
            {t("planAdherence", { percentage: adherencePercentage })}
          </span>
        </div>
        <div className="mt-2 flex items-baseline gap-1.5">
          <strong className="font-display text-xl sm:text-2xl font-bold text-[var(--color-text)] tabular-nums">
            {totalVolumeKg > 0 ? formatVolumeKg(totalVolumeKg, locale) : "0 kg"}
          </strong>
        </div>
        <p className="mt-1.5 text-[11px] text-neutral-500">{t("cumulativeWeight")}</p>
      </div>

      {/* Calorie Adherence Card */}
      <Link
        href="/nutrition"
        className="col-span-2 rounded-2xl border border-neutral-200 bg-white p-3.5 sm:p-4 flex items-center justify-between gap-3 hover:border-neutral-300 transition-colors"
      >
        <div>
          <div className="flex items-center gap-1.5">
            <Utensils aria-hidden="true" className="text-[var(--color-action)]" size={14} />
            <span className="text-xs font-semibold text-neutral-500">{t("calorieAdherence")}</span>
          </div>
          <div className="mt-1.5 flex items-baseline gap-1.5">
            <strong className="font-display text-xl sm:text-2xl font-bold text-[var(--color-text)] tabular-nums">
              {nutrition && nutrition.loggedDays > 0 ? `${nutrition.adherencePercentage}%` : "—"}
            </strong>
            {nutrition && nutrition.loggedDays > 0 ? (
              <span className="text-xs font-medium text-neutral-500">
                {t("onTarget", { days: nutrition.loggedDays })}
              </span>
            ) : null}
          </div>
          <p className="mt-1 text-[11px] text-neutral-500">
            {nutrition && nutrition.loggedDays > 0
              ? nutrition.targetDailyCalories > 0
                ? t("avgCaloriesGoal", {
                    avg: nutrition.avgDailyCalories.toLocaleString(bcp47),
                    goal: nutrition.targetDailyCalories.toLocaleString(bcp47),
                  })
                : t("avgCaloriesDay", {
                    avg: nutrition.avgDailyCalories.toLocaleString(bcp47),
                  })
              : t("logMealsPrompt")}
          </p>
        </div>
        <span className="shrink-0 rounded-xl bg-neutral-100 px-2.5 py-1.5 text-xs font-semibold text-[var(--color-text)]">
          {t("nutritionLink")}
        </span>
      </Link>
    </section>
  );
}
