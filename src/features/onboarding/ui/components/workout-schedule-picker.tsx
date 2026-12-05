"use client";

import { useTranslations } from "next-intl";
import { useMemo, useState } from "react";

import {
  calculateWeeklyScheduleStats,
  MAX_SESSIONS_PER_WEEK,
  MAX_WEEKLY_SLOTS,
} from "../../domain/workout-times-normalizer";
import type { DayOfWeekKey, PreferredWorkoutTimesMap } from "../../domain/workout-times-normalizer";
import { AvailabilityScheduler } from "./scheduler/availability-scheduler";
import { mapToWeekAvailability, weekAvailabilityToMap } from "./scheduler/types";
import type { WeekAvailability } from "./scheduler/types";

interface WorkoutSchedulePickerProps {
  value: Partial<Record<DayOfWeekKey, string[]>> | string[] | Record<string, string[]> | undefined;
  onChange: (updated: PreferredWorkoutTimesMap) => void;
  "aria-invalid"?: boolean;
  "aria-describedby"?: string;
  disabled?: boolean;
  className?: string;
  showTitle?: boolean;
  compact?: boolean;
}

export function WorkoutSchedulePicker({
  value,
  onChange,
  "aria-invalid": invalid,
  "aria-describedby": describedBy,
  disabled = false,
  className = "",
}: WorkoutSchedulePickerProps) {
  const t = useTranslations("onboarding.schedule");
  const tReview = useTranslations("onboarding.review");
  const [limitHit, setLimitHit] = useState(false);

  // Convert input value to WeekAvailability
  const weekState = useMemo(() => mapToWeekAvailability(value), [value]);

  // Convert map to metrics
  const mapValue = useMemo(() => weekAvailabilityToMap(weekState), [weekState]);
  const stats = useMemo(() => calculateWeeklyScheduleStats(mapValue), [mapValue]);

  const trainingSessions = Math.min(stats.totalSlotsCount, MAX_SESSIONS_PER_WEEK);
  const recoverySessions = stats.totalSlotsCount - trainingSessions;

  const handleSchedulerChange = (nextWeek: WeekAvailability) => {
    if (disabled) {
      return;
    }
    const nextMap = weekAvailabilityToMap(nextWeek);
    const nextCount = calculateWeeklyScheduleStats(nextMap).totalSlotsCount;
    // Removing slots is always allowed; adding past the cap is not.
    if (nextCount > MAX_WEEKLY_SLOTS && nextCount > stats.totalSlotsCount) {
      setLimitHit(true);
      return;
    }
    setLimitHit(false);
    onChange(nextMap);
  };

  return (
    <div
      role="group"
      aria-label={tReview("workoutSchedule")}
      aria-invalid={invalid}
      aria-describedby={describedBy}
      className={`space-y-3 font-body validation-group ${className}`}
      data-testid="workout-schedule-picker"
    >
      {/* Row-by-Row Availability Scheduler */}
      <AvailabilityScheduler value={weekState} onChange={handleSchedulerChange} step={30} />

      {/* Weekly summary: training vs recovery, total time */}
      <div className="px-3.5 py-2 rounded-xl bg-neutral-50 border border-neutral-200/80 flex items-center justify-between text-xs text-neutral-600">
        <div className="flex flex-wrap items-center gap-2">
          {stats.hasSchedule ? (
            <>
              <span className="font-semibold text-neutral-900">
                {trainingSessions === 1
                  ? t("trainingSessionSingle", { count: trainingSessions })
                  : t("trainingSessionPlural", { count: trainingSessions })}
              </span>
              {recoverySessions > 0 && (
                <>
                  <span className="text-neutral-300">+</span>
                  <span className="text-emerald-700">
                    {recoverySessions === 1
                      ? t("recoverySessionSingle", { count: recoverySessions })
                      : t("recoverySessionPlural", { count: recoverySessions })}
                  </span>
                </>
              )}
              <span className="text-neutral-300">•</span>
              <span>{t("hoursPerWeek", { hours: stats.totalHoursPerWeek })}</span>
            </>
          ) : (
            <span className="text-amber-700 font-medium">{t("noWorkoutDays")}</span>
          )}
        </div>

        <div className="text-[11px] text-neutral-400 font-medium">
          {stats.restDays.length === 1
            ? t("restDaySingle", { count: stats.restDays.length })
            : t("restDayPlural", { count: stats.restDays.length })}
        </div>
      </div>

      {/* Guidance */}
      <p className="text-[11px] leading-relaxed text-neutral-500" data-testid="schedule-guidance">
        {t("guidance", { maxSessions: MAX_SESSIONS_PER_WEEK })}
      </p>

      {limitHit && (
        <p className="text-xs font-medium text-amber-700" role="status">
          {t("limitHit", { maxSlots: MAX_WEEKLY_SLOTS })}
        </p>
      )}
    </div>
  );
}

export { AvailabilityScheduler } from "./scheduler/availability-scheduler";
export type { WeekAvailability, DayAvailability, TimeRange, DayKey } from "./scheduler/types";
