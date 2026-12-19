"use client";

import { ArrowRight } from "lucide-react";
import { useFormatter, useNow, useTranslations } from "next-intl";
import Link from "next/link";

import type { LastWorkout } from "@/features/home/model/home-page.types";
import { NAV_FORWARD } from "@/shared/ui/transition-types";

interface LastWorkoutSectionProps {
  workout: LastWorkout;
}

export function LastWorkoutSection({ workout }: LastWorkoutSectionProps) {
  const t = useTranslations("home.lastWorkout");
  const format = useFormatter();
  const now = useNow({ updateInterval: 60_000 });

  // Zero volume or form score means "not measured", so those tiles are left out.
  const stats = [
    { id: "sets", value: format.number(workout.totalSets), label: t("sets") },
    workout.totalVolumeKg > 0
      ? { id: "volume", value: `${format.number(workout.totalVolumeKg)} kg`, label: t("volume") }
      : null,
    workout.formScore > 0 ? { id: "form", value: `${workout.formScore}%`, label: t("form") } : null,
  ].filter((stat) => stat !== null);

  return (
    <section className="content-section">
      <div className="content-section__header">
        <h2>{t("title")}</h2>
        {workout.date ? (
          <span className="text-sm text-[var(--color-text-muted)]">
            {format.relativeTime(new Date(workout.date), now)}
          </span>
        ) : null}
      </div>

      <dl className="grid grid-cols-[repeat(auto-fit,minmax(0,1fr))] gap-3">
        {stats.map((stat) => (
          <div className="rounded-xl bg-[var(--color-surface-subtle)] px-3 py-2.5" key={stat.id}>
            <dt className="text-xs text-[var(--color-text-muted)]">{stat.label}</dt>
            <dd className="data-value m-0 text-lg font-semibold">{stat.value}</dd>
          </div>
        ))}
      </dl>
      {workout.formScore > 0 ? (
        <p className="mt-2 text-xs text-[var(--color-text-muted)]">{t("formHint")}</p>
      ) : null}

      <Link className="text-action mt-3" href="/progress" transitionTypes={NAV_FORWARD}>
        <span>{t("seeProgress")}</span>
        <ArrowRight aria-hidden="true" size={17} />
      </Link>
    </section>
  );
}
