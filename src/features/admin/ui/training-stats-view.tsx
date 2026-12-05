"use client";

import { timestampDate } from "@bufbuild/protobuf/wkt";
import { useQuery } from "@tanstack/react-query";
import { ArrowUpRight, RefreshCw } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import Link from "next/link";
import { useState } from "react";

import { fetchAdminTrainingStats } from "@/features/admin/api/admin-user-training-service";
import {
  getTrainingCompletionRate,
  getTrainingSessionTotals,
  type TrainingStatsRange,
} from "@/features/admin/model/training-stats";
import type {
  TrainingDayStats,
  TrainingExerciseStats,
} from "@/shared/api/gen/contracts/core/workout_execution/v1/message/workout_execution_messages_pb";
import { Button } from "@/shared/ui/button";

import { TrainingStatsCharts } from "./training-stats-charts";

const refreshMs = 60_000;
const ranges = [7, 30] as const;
const statusFields = ["completed", "aborted", "anomalous", "inProgress"] as const;
const panel =
  "min-w-0 rounded-[var(--radius-card)] border border-[var(--color-border)] bg-[var(--color-surface)] p-4 md:p-5";

export function TrainingStatsView() {
  const t = useTranslations("adminTraining");
  const locale = useLocale();
  const [range, setRange] = useState<TrainingStatsRange>(7);
  const statsQuery = useQuery({
    queryKey: ["admin-training-stats", range],
    queryFn: () => fetchAdminTrainingStats(range),
    staleTime: refreshMs,
    refetchInterval: refreshMs,
    refetchIntervalInBackground: false,
    refetchOnWindowFocus: true,
    retry: false,
  });

  const result = statsQuery.data;
  const generatedAt = result?.stats.generatedAt;
  const lastUpdated = generatedAt
    ? new Intl.DateTimeFormat(locale, {
        dateStyle: "short",
        timeStyle: "medium",
        timeZone: "Asia/Ho_Chi_Minh",
      }).format(timestampDate(generatedAt))
    : undefined;

  return (
    <div className="space-y-5">
      <header className="flex flex-wrap items-start justify-between gap-x-6 gap-y-4 border-b border-[var(--color-border)] pb-4">
        <div className="min-w-0">
          <h1 className="font-display text-2xl font-bold text-[var(--color-text)] md:text-3xl">
            {t("title")}
          </h1>
          <p className="mt-1 max-w-prose text-sm text-[var(--color-text-muted)]">{t("intro")}</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <fieldset className="flex rounded-[var(--radius-input)] border border-[var(--color-border)] bg-[var(--color-surface)] p-0.5">
            <legend className="sr-only">{t("range")}</legend>
            {ranges.map((days) => (
              <label key={days} className="cursor-pointer">
                <input
                  type="radio"
                  name="training-stats-range"
                  className="peer sr-only"
                  checked={range === days}
                  onChange={() => setRange(days)}
                />
                <span className="flex min-h-10 items-center rounded-[var(--radius-input)] px-2.5 text-sm font-medium text-[var(--color-text-muted)] hover:text-[var(--color-text)] peer-checked:bg-[var(--color-action-soft)] peer-checked:text-[var(--color-action)] peer-focus-visible:outline-2 peer-focus-visible:outline-offset-1 peer-focus-visible:outline-[var(--color-action)]">
                  {t("rangeOption", { days })}
                </span>
              </label>
            ))}
          </fieldset>
          {result && (
            <Button
              type="button"
              variant="secondary"
              size="icon"
              aria-label={t("refresh")}
              title={t("refresh")}
              loading={statsQuery.isFetching}
              onClick={() => void statsQuery.refetch()}
            >
              <RefreshCw aria-hidden="true" className="size-4" />
            </Button>
          )}
        </div>
      </header>

      {lastUpdated && (
        <p className="text-xs text-[var(--color-text-muted)]">
          {t("updatedAt", { time: lastUpdated })}
        </p>
      )}
      {statsQuery.isError && (
        <div
          role="alert"
          className="flex flex-wrap items-center justify-between gap-3 rounded-[var(--radius-input)] border border-[var(--color-border)] bg-[var(--color-surface)] p-3"
        >
          <p className="text-sm text-[var(--color-danger)]">
            {t(result ? "refreshFailed" : "loadFailed")}
          </p>
          <Button
            type="button"
            variant="secondary"
            loading={statsQuery.isFetching}
            onClick={() => void statsQuery.refetch()}
          >
            {t("retry")}
          </Button>
        </div>
      )}
      {statsQuery.isPending && (
        <div role="status" className="grid gap-3 xl:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
          <span className="sr-only">{t("loading")}</span>
          <div className={`${panel} min-h-60 motion-safe:animate-pulse`} aria-hidden="true" />
          <div className={`${panel} min-h-40 motion-safe:animate-pulse`} aria-hidden="true" />
        </div>
      )}
      {result && (
        <div className="grid items-start gap-4 xl:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
          <CompletionPanel key={range} days={result.stats.days} />
          <TopExercises
            exercises={result.stats.topExercises}
            names={result.exerciseNames}
            retrying={statsQuery.isFetching}
            onRetry={() => void statsQuery.refetch()}
          />
        </div>
      )}
    </div>
  );
}

function CompletionPanel({ days }: { days: TrainingDayStats[] }) {
  const t = useTranslations("adminTraining");
  const locale = useLocale();
  const [selectedDate, setSelectedDate] = useState<string>();
  const selected = days.find((day) => day.date === selectedDate) ?? days.at(-1);
  const totals = getTrainingSessionTotals(days);
  const percent = new Intl.NumberFormat(locale, { style: "percent", maximumFractionDigits: 1 });
  const dateLabel = new Intl.DateTimeFormat(locale, {
    weekday: "short",
    day: "numeric",
    month: "short",
    timeZone: "UTC",
  });
  const displayDate = (date: string) => dateLabel.format(new Date(`${date}T00:00:00Z`));
  const displayRate = (counts: Parameters<typeof getTrainingCompletionRate>[0]) => {
    const rate = getTrainingCompletionRate(counts);
    return rate === null ? t("notAvailable") : percent.format(rate);
  };

  return (
    <section className={panel} aria-labelledby="training-completion">
      <h2 id="training-completion" className="text-base font-semibold">
        {t("completionTitle")}
      </h2>
      <p className="mt-1 text-sm text-[var(--color-text-muted)]">{t("completionHelp")}</p>
      <dl className="mt-4 grid grid-cols-2 gap-2 border-y border-[var(--color-border)] py-3 text-sm">
        <div>
          <dt className="text-[var(--color-text-muted)]">{t("periodRate")}</dt>
          <dd className="mt-1 text-xl font-semibold tabular-nums">{displayRate(totals)}</dd>
        </div>
        <div>
          <dt className="text-[var(--color-text-muted)]">{t("periodSessions")}</dt>
          <dd className="mt-1 text-xl font-semibold tabular-nums">
            {totals.total.toLocaleString(locale)}
          </dd>
        </div>
      </dl>
      <div className="mt-4">
        {totals.total === 0n ? (
          <p className="rounded-[var(--radius-input)] bg-[var(--color-surface-subtle)] p-4 text-sm text-[var(--color-text-muted)]">
            {t("noSessions")}
          </p>
        ) : (
          <TrainingStatsCharts days={days} selectedDate={selected?.date} />
        )}
      </div>
      {selected && (
        <div className="mt-3 space-y-3 border-t border-[var(--color-border)] pt-3">
          <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
            <label htmlFor="training-stats-day" className="font-semibold">
              {t("dailyDetails")}
            </label>
            <select
              id="training-stats-day"
              value={selected.date}
              onChange={(event) => setSelectedDate(event.currentTarget.value)}
              className="min-h-10 max-w-full rounded-[var(--radius-input)] border border-[var(--color-border)] bg-[var(--color-surface)] px-2.5 text-[var(--color-text)]"
            >
              {days.toReversed().map((day) => (
                <option key={day.date} value={day.date}>
                  {displayDate(day.date)}
                </option>
              ))}
            </select>
          </div>
          <dl className="grid grid-cols-2 gap-2 rounded-[var(--radius-input)] bg-[var(--color-surface-subtle)] p-3 text-xs sm:grid-cols-4">
            {statusFields.map((field) => (
              <div key={field}>
                <dt className="text-[var(--color-text-muted)]">{t(`status.${field}`)}</dt>
                <dd className="mt-1 text-base font-semibold tabular-nums">
                  {selected[field].toLocaleString(locale)}
                </dd>
              </div>
            ))}
          </dl>
          <p className="text-xs text-[var(--color-text-muted)]">
            {t("dailyRate", { rate: displayRate(selected) })}
          </p>
          <details className="text-sm">
            <summary className="min-h-9 cursor-pointer font-medium text-[var(--color-action)]">
              {t("dataTable")}
            </summary>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs tabular-nums">
                <caption className="sr-only">{t("dataTable")}</caption>
                <thead className="text-[var(--color-text-muted)]">
                  <tr>
                    <th scope="col" className="p-2">
                      {t("date")}
                    </th>
                    {statusFields.map((field) => (
                      <th scope="col" className="p-2 text-right" key={field}>
                        {t(`status.${field}`)}
                      </th>
                    ))}
                    <th scope="col" className="p-2 text-right">
                      {t("completionTitle")}
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {days.map((day) => (
                    <tr key={day.date} className="border-t border-[var(--color-border)]">
                      <th scope="row" className="whitespace-nowrap p-2 font-medium">
                        {displayDate(day.date)}
                      </th>
                      {statusFields.map((field) => (
                        <td key={field} className="p-2 text-right">
                          {day[field].toLocaleString(locale)}
                        </td>
                      ))}
                      <td className="whitespace-nowrap p-2 text-right">{displayRate(day)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </details>
        </div>
      )}
    </section>
  );
}

function TopExercises({
  exercises,
  names,
  retrying,
  onRetry,
}: {
  exercises: TrainingExerciseStats[];
  names: ReadonlyMap<string, string> | null;
  retrying: boolean;
  onRetry: () => void;
}) {
  const t = useTranslations("adminTraining");
  const max = Number(exercises[0]?.workoutCount ?? 0n);

  return (
    <section className={panel} aria-labelledby="training-top-exercises">
      <h2 id="training-top-exercises" className="text-base font-semibold">
        {t("topTitle")}
      </h2>
      <p className="mt-1 text-sm text-[var(--color-text-muted)]">{t("topHelp")}</p>
      {names === null && exercises.length > 0 && (
        <div
          role="alert"
          className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-[var(--radius-input)] bg-[var(--color-surface-subtle)] p-3"
        >
          <p className="text-sm text-[var(--color-danger)]">{t("namesFailed")}</p>
          <Button type="button" variant="secondary" loading={retrying} onClick={onRetry}>
            {t("retry")}
          </Button>
        </div>
      )}
      {exercises.length === 0 ? (
        <p className="mt-4 rounded-[var(--radius-input)] bg-[var(--color-surface-subtle)] p-4 text-sm text-[var(--color-text-muted)]">
          {t("noExercises")}
        </p>
      ) : (
        <ol className="mt-2 divide-y divide-[var(--color-border)]">
          {exercises.map((exercise) => {
            const name = names?.get(exercise.exerciseId);
            return (
              <li key={exercise.exerciseId} className="space-y-1.5 py-2.5">
                <div className="flex items-baseline justify-between gap-2 text-sm">
                  {name ? (
                    <Link
                      href={`/admin/exercises/${encodeURIComponent(exercise.exerciseId)}`}
                      className="inline-flex min-w-0 items-center gap-1 break-words font-medium hover:text-[var(--color-action)] hover:underline"
                    >
                      <span className="min-w-0 break-words">{name}</span>
                      <ArrowUpRight
                        aria-hidden="true"
                        className="size-3.5 shrink-0 text-[var(--color-text-muted)]"
                      />
                    </Link>
                  ) : (
                    <span className="min-w-0 break-all font-medium">{exercise.exerciseId}</span>
                  )}
                  <span className="shrink-0 text-xs tabular-nums text-[var(--color-text-muted)]">
                    {t("workouts", { count: Number(exercise.workoutCount) })}
                  </span>
                </div>
                <div
                  aria-hidden="true"
                  className="h-1.5 overflow-hidden rounded-full bg-[var(--color-surface-subtle)]"
                >
                  <div
                    className="h-full rounded-full bg-[var(--color-action)]"
                    style={{
                      width: `${max > 0 ? (Number(exercise.workoutCount) / max) * 100 : 0}%`,
                    }}
                  />
                </div>
              </li>
            );
          })}
        </ol>
      )}
    </section>
  );
}
