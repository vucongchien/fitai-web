import { useTranslations } from "next-intl";

import {
  classifySets,
  type MuscleWeekSets,
  type SetRange,
  type SetStatus,
} from "@/shared/training/training-insights";

const STATUS_BAR: Record<SetStatus, string> = {
  none: "bg-neutral-200",
  below: "bg-[var(--color-action)]",
  inRange: "bg-[var(--color-action)]",
  above: "bg-[var(--color-effort)]",
};

export function setsEncouragement(muscles: readonly MuscleWeekSets[], range: SetRange): string {
  const statuses = muscles.map((muscle) => classifySets(muscle.sets, range));
  if (statuses.length === 0) {
    return "No sets yet this week — your first session will start filling this in.";
  }
  const inRange = statuses.filter((status) => status === "inRange").length;
  if (statuses.includes("above")) {
    return `Strong week! A muscle above ${range.max} sets may need extra recovery.`;
  }
  if (inRange === statuses.length) {
    return "Every trained muscle is in the growth range — great balance.";
  }
  if (inRange > 0) {
    return `${inRange} ${inRange === 1 ? "muscle is" : "muscles are"} in the growth range. Keep adding sets to the rest.`;
  }
  return `Good start — aim for ${range.min}–${range.max} sets per muscle across the week.`;
}

function setsHint(sets: number, range: SetRange): string {
  switch (classifySets(sets, range)) {
    case "none":
      return "not trained yet";
    case "below":
      return `${range.min - sets} more to reach ${range.min}`;
    case "inRange":
      return "in the growth range";
    default:
      return `above ${range.max}, prioritise recovery`;
  }
}

interface MuscleSetsListProps {
  muscles: readonly MuscleWeekSets[];
  range: SetRange;
}

/** This week's sets per muscle; thin marks show where the recommended range starts and ends. */
export function MuscleSetsList({ muscles, range }: MuscleSetsListProps) {
  const t = useTranslations("workout.stats");
  if (muscles.length === 0) {
    return null;
  }
  const scaleMax = Math.max(range.max + 4, ...muscles.map((muscle) => muscle.sets));

  return (
    <ul className="space-y-2.5">
      {muscles.map((muscle) => (
        <li
          key={muscle.muscle}
          tabIndex={0}
          aria-label={t("muscleSetsAria", {
            muscle: muscle.label,
            sets: muscle.sets,
            hint: setsHint(muscle.sets, range),
          })}
          className="group relative grid grid-cols-[96px_1fr_32px] items-center gap-2 rounded-lg outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-action)]"
        >
          <span
            aria-hidden="true"
            className="pointer-events-none absolute bottom-full left-24 z-20 mb-1.5 w-max max-w-60 rounded-xl border border-neutral-200 bg-white px-3 py-1.5 text-[11px] text-[var(--color-text)] opacity-0 shadow-lg transition-opacity group-hover:opacity-100 group-focus-visible:opacity-100"
          >
            <strong>{muscle.label}</strong> · {t("muscleSetCount", { sets: muscle.sets })} ·{" "}
            {setsHint(muscle.sets, range)}
          </span>
          <span className="truncate text-xs font-semibold text-neutral-700">{muscle.label}</span>
          <div className="relative h-2.5 rounded-full bg-neutral-100">
            <div
              className={`h-full rounded-full ${STATUS_BAR[classifySets(muscle.sets, range)]}`}
              style={{ width: `${Math.min(100, (muscle.sets / scaleMax) * 100)}%` }}
            />
            {[range.min, range.max].map((mark) => (
              <span
                key={mark}
                aria-hidden="true"
                className="absolute -inset-y-0.5 w-px bg-neutral-400"
                style={{ left: `${(mark / scaleMax) * 100}%` }}
              />
            ))}
          </div>
          <span className="text-right text-xs font-bold tabular-nums text-[var(--color-text)]">
            {muscle.sets}
          </span>
        </li>
      ))}
    </ul>
  );
}
