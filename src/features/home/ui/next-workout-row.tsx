"use client";

import { ChevronRight, Dumbbell } from "lucide-react";
import { useFormatter, useTranslations } from "next-intl";
import Link from "next/link";

import type { NextWorkout } from "@/features/home/model/home-page.types";
import { NAV_FORWARD } from "@/shared/ui/transition-types";

interface NextWorkoutRowProps {
  workout: NextWorkout;
}

export function NextWorkoutRow({ workout }: NextWorkoutRowProps) {
  const t = useTranslations("home.timeline");
  const format = useFormatter();
  // A calendar day, not an instant: pin parse and format to UTC so no zone shifts it.
  const day = format.dateTime(new Date(`${workout.date}T00:00:00Z`), {
    weekday: "short",
    day: "numeric",
    month: "short",
    timeZone: "UTC",
  });

  return (
    <Link
      className="flex items-center gap-3 rounded-xl border border-[var(--color-border)] px-3.5 py-3 hover:bg-[var(--color-action-soft)]"
      href={workout.href}
      transitionTypes={NAV_FORWARD}
    >
      <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-[var(--color-action-soft)] text-[var(--color-action)]">
        <Dumbbell aria-hidden="true" size={16} />
      </span>
      <span className="flex min-w-0 flex-1 flex-col">
        <span className="text-xs font-semibold text-[var(--color-text-muted)]">
          {t("nextWorkout", { day })}
        </span>
        <strong className="truncate text-sm">{workout.title}</strong>
      </span>
      <ChevronRight aria-hidden="true" className="text-[var(--color-text-muted)]" size={18} />
    </Link>
  );
}
