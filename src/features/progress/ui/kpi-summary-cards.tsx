import {
  Activity,
  CalendarDays,
  Flame,
  Scale,
  TrendingDown,
  TrendingUp,
  Utensils,
} from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import Link from "next/link";

import { formatLiftedVolume, type TrainingInsights } from "@/shared/training/training-insights";

import type { BodyMetricEntry, ProgressNutritionSummary } from "../model/types";

interface KpiSummaryCardsProps {
  currentWeightKg: number;
  targetWeightKg: number;
  currentBodyFatPercent: number;
  targetBodyFatPercent: number;
  streakDays: number | null;
  training: TrainingInsights;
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
  training,
  entries,
  nutrition,
}: KpiSummaryCardsProps) {
  const t = useTranslations("profile.progress.kpi");
  const locale = useLocale();
  const weightDelta = computeDelta(entries, "weightKg");

  // Bodyweight-only training has no volume, so sets stand in when the window covers every session.
  const lifetimeLine = (insights: TrainingInsights) => {
    if (insights.status !== "ready") {
      return t("lifetimeUnavailable");
    }
    const count = insights.lifetimeSessions;
    if (count === 0) {
      return t("noWorkoutsYet");
    }
    if (insights.lifetimeVolumeKg > 0) {
      return t("lifetimeTotals", {
        count,
        volume: formatLiftedVolume(insights.lifetimeVolumeKg, locale),
      });
    }
    const windowSessions = insights.weeks.reduce((sum, week) => sum + week.sessions, 0);
    const sets = insights.weeks.reduce((sum, week) => sum + week.sets, 0);
    return windowSessions >= count && sets > 0
      ? t("lifetimeSets", { count, sets })
      : t("lifetimeSessionsOnly", { count });
  };
  const bfDelta = computeDelta(entries, "bodyFatPercent");

  return (
    <section aria-label={t("sectionAria")} className="grid grid-cols-2 auto-rows-fr gap-3">
      {/* Weight Card */}
      <div className="h-full min-w-0 rounded-2xl border border-neutral-200 bg-white p-3.5 sm:p-4 flex flex-col justify-between">
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs font-semibold text-neutral-500 truncate">
            {t("currentWeight")}
          </span>
          <Scale aria-hidden="true" className="shrink-0 text-neutral-400" size={16} />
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
          <Activity aria-hidden="true" className="shrink-0 text-neutral-400" size={16} />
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
      {streakDays != null && (
        <div className="h-full min-w-0 rounded-2xl border border-neutral-200 bg-white p-3.5 sm:p-4 flex flex-col justify-between">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-semibold text-neutral-500 truncate">
              {t("activeStreak")}
            </span>
            <Flame aria-hidden="true" className="shrink-0 text-neutral-400" size={16} />
          </div>
          <div className="mt-2 flex items-baseline gap-1.5">
            <strong className="font-display text-xl sm:text-2xl font-bold text-[var(--color-text)] tabular-nums">
              {streakDays}
            </strong>
            <span className="text-xs font-medium text-neutral-500">
              {streakDays === 1 ? t("daySingular") : t("dayPlural")}
            </span>
          </div>
          <p className="mt-1.5 text-[11px] text-neutral-500">{lifetimeLine(training)}</p>
        </div>
      )}

      <ThisWeekCard training={training} />

      {/* Calorie Adherence Card */}
      <Link
        href="/nutrition"
        className="col-span-2 rounded-2xl border border-neutral-200 bg-white p-3.5 sm:p-4 flex items-center justify-between gap-3 hover:border-neutral-300 transition-colors"
      >
        <div>
          <div className="flex items-center gap-1.5">
            <Utensils aria-hidden="true" className="text-neutral-400" size={14} />
            <span className="text-xs font-semibold text-neutral-500">{t("calorieAdherence")}</span>
          </div>
          <div className="mt-1.5 flex items-baseline gap-1.5">
            <strong className="font-display text-xl sm:text-2xl font-bold text-[var(--color-text)] tabular-nums">
              {nutrition?.adherencePercentage != null ? `${nutrition.adherencePercentage}%` : "—"}
            </strong>
            {nutrition?.adherencePercentage != null ? (
              <span className="text-xs font-medium text-neutral-500">
                {t("onTargetScored", { days: nutrition.scoredDays })}
              </span>
            ) : nutrition && nutrition.loggedDays > 0 && nutrition.targetDailyCalories <= 0 ? (
              <span className="text-xs font-medium text-neutral-500">{t("noCalorieTarget")}</span>
            ) : null}
          </div>
          <p className="mt-1 text-[11px] text-neutral-500">
            {nutrition && nutrition.loggedDays > 0
              ? nutrition.targetDailyCalories > 0
                ? t("avgCaloriesGoal", {
                    avg: nutrition.avgDailyCalories.toLocaleString(locale),
                    goal: nutrition.targetDailyCalories.toLocaleString(locale),
                  })
                : t("avgCaloriesDay", {
                    avg: nutrition.avgDailyCalories.toLocaleString(locale),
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

function WeekDelta({ current, previous }: { current: number; previous: number }) {
  const t = useTranslations("profile.progress.kpi");
  const delta = current - previous;
  if (delta === 0) {
    return <span>{t("sameAsLastWeek")}</span>;
  }
  return (
    <span
      className={`inline-flex items-center gap-0.5 font-semibold ${
        delta > 0 ? "text-[var(--color-recovery-strong)]" : "text-neutral-600"
      }`}
    >
      {delta > 0 ? <TrendingUp size={12} /> : <TrendingDown size={12} />}
      {t("versusLastWeek", { delta: delta > 0 ? "+" + delta : String(delta) })}
    </span>
  );
}

function ThisWeekCard({ training }: { training: TrainingInsights }) {
  const t = useTranslations("profile.progress.kpi");
  const current = training.status === "ready" ? training.weeks.at(-1) : undefined;
  const previous = training.status === "ready" ? training.weeks.at(-2) : undefined;

  return (
    <div className="rounded-2xl border border-neutral-200 bg-white p-3.5 sm:p-4 flex flex-col justify-between">
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs font-semibold text-neutral-500">{t("thisWeek")}</span>
        <CalendarDays aria-hidden="true" className="shrink-0 text-neutral-400" size={16} />
      </div>
      <div className="mt-2 flex items-baseline gap-1.5">
        <strong className="font-display text-xl sm:text-2xl font-bold text-[var(--color-text)] tabular-nums">
          {current ? current.sets : "—"}
        </strong>
        {current ? <span className="text-xs font-medium text-neutral-500">{t("sets")}</span> : null}
      </div>
      <div className="mt-1.5 flex flex-wrap items-center gap-x-1.5 text-[11px] text-neutral-500">
        {current ? (
          <>
            <span>
              {t("weeklySessions", { count: current.sessions, minutes: current.minutes })}
            </span>
            {previous && (current.sets > 0 || previous.sets > 0) ? (
              <WeekDelta current={current.sets} previous={previous.sets} />
            ) : null}
          </>
        ) : (
          <span>{t("trainingUnavailable")}</span>
        )}
      </div>
    </div>
  );
}
