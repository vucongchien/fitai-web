"use client";

import { Award, Dumbbell, Flame, Zap } from "lucide-react";
import { useFormatter, useTranslations } from "next-intl";
import Link from "next/link";
import type { ReactNode } from "react";

import { cn } from "@/shared/lib/cn";

import { PROFILE_HISTORY_LIMIT, type ProfileStatsVM } from "../model/gamification.types";

interface ProfileStatsGridProps {
  stats: ProfileStatsVM;
}

export function ProfileStatsGrid({ stats }: ProfileStatsGridProps) {
  const t = useTranslations("profile.stats");
  const format = useFormatter();
  const level = stats.levelProgress;
  const levelHint =
    level && level.xpToNextLevel !== null
      ? t("levelToNext", { xp: format.number(level.xpToNextLevel), next: level.level + 1 })
      : undefined;
  const items: {
    id: string;
    label: string;
    value: string;
    icon: ReactNode;
    bg: string;
    href?: string;
    progress?: number | null;
    hint?: string;
  }[] = [
    {
      id: "streak",
      label: t("dayStreak"),
      value: stats.streakDays?.toString() ?? "--",
      icon: <Flame className="h-5 w-5 text-amber-500 fill-amber-500" />,
      bg: "bg-amber-500/10",
      href: undefined,
    },
    level
      ? {
          id: "level",
          label:
            level.xpToNextLevel === null
              ? t("levelXp", { xp: format.number(level.totalXp) })
              : t("levelXpOf", {
                  xp: format.number(level.totalXp),
                  target: format.number(level.totalXp + level.xpToNextLevel),
                }),
          value: t("levelTitle", { level: level.level }),
          icon: <Zap className="h-5 w-5 text-indigo-500 fill-indigo-500" />,
          bg: "bg-indigo-500/10",
          progress: level.progressPercent,
          hint: levelHint,
        }
      : {
          id: "xp",
          label: t("totalXp"),
          value: stats.totalXp === null ? "--" : format.number(stats.totalXp),
          icon: <Zap className="h-5 w-5 text-indigo-500 fill-indigo-500" />,
          bg: "bg-indigo-500/10",
        },
    {
      id: "workouts",
      label: t("workoutsCompleted"),
      value:
        stats.completedWorkouts === PROFILE_HISTORY_LIMIT
          ? `${PROFILE_HISTORY_LIMIT}+`
          : (stats.completedWorkouts?.toString() ?? "--"),
      icon: <Dumbbell className="h-5 w-5 text-emerald-500" />,
      bg: "bg-emerald-500/10",
      href: undefined,
    },
    {
      id: "rank",
      label: t("leagueRank"),
      value: stats.leaderboardRank ? `#${stats.leaderboardRank}` : "--",
      icon: <Award className="h-5 w-5 text-amber-500" />,
      bg: "bg-amber-500/10",
      href: "/leaderboard",
    },
  ];

  return (
    <div className="w-full">
      <div className="text-[13px] font-bold tracking-wider text-neutral-400 uppercase mb-3 px-1">
        {t("title")}
      </div>
      <div className="grid grid-cols-2 auto-rows-fr gap-3">
        {items.map((item) => {
          const content = (
            <div
              className={cn(
                "flex h-full items-center gap-3.5 p-3.5 rounded-2xl border border-neutral-200/90 bg-white shadow-2xs transition-all",
                item.href
                  ? "hover:border-action/40 hover:shadow-xs group cursor-pointer"
                  : "hover:shadow-xs",
              )}
            >
              <div
                className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl ${item.bg}`}
              >
                {item.icon}
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-1">
                  <div className="text-[17px] font-bold text-neutral-900 leading-tight truncate">
                    {item.value}
                  </div>
                  {item.href && (
                    <span
                      aria-hidden="true"
                      className="text-[11px] leading-none text-[var(--color-action)] font-bold opacity-0 group-hover:opacity-100 transition-opacity"
                    >
                      →
                    </span>
                  )}
                </div>
                {item.progress !== undefined && item.progress !== null ? (
                  <div
                    aria-label={item.hint}
                    aria-valuemax={100}
                    aria-valuemin={0}
                    aria-valuenow={Math.round(item.progress)}
                    className="relative mt-1 h-4 w-full overflow-hidden rounded-full bg-indigo-500/15"
                    role="progressbar"
                    title={item.hint}
                  >
                    <div
                      className="absolute inset-y-0 left-0 rounded-full bg-indigo-300"
                      style={{ width: `${item.progress}%` }}
                    />
                    <span className="relative flex h-full items-center justify-center text-[10px] font-semibold tabular-nums leading-none text-indigo-900">
                      {item.label}
                    </span>
                  </div>
                ) : (
                  <div className="text-[12px] font-medium text-neutral-500 leading-tight mt-0.5 truncate">
                    {item.label}
                  </div>
                )}
              </div>
            </div>
          );

          if (item.href) {
            return (
              <Link
                key={item.id}
                href={item.href}
                className="block h-full focus:outline-none focus-visible:ring-2 focus-visible:ring-action rounded-2xl"
                aria-label={`View ${item.label}: ${item.value}`}
              >
                {content}
              </Link>
            );
          }

          return (
            <div key={item.id} className="h-full">
              {content}
            </div>
          );
        })}
      </div>
    </div>
  );
}
