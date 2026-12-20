"use client";

import { Flame, Zap } from "lucide-react";
import { useFormatter, useTranslations } from "next-intl";
import Link from "next/link";
import { useSyncExternalStore } from "react";
import { createPortal } from "react-dom";

import { cn } from "@/shared/lib/cn";
import { appHeaderSlot, todayHeaderSlot } from "@/shared/ui/header-badge-slots";

import type { LevelProgressVM } from "../model/gamification.types";

interface HeaderGamificationChipsProps {
  streakDays: number | null;
  isActiveToday: boolean;
  coins: number | null;
  levelProgress?: LevelProgressVM;
  usePortal?: boolean;
}

const getServerSlot = () => null;

const subscribeMedia = (callback: () => void) => {
  if (typeof window === "undefined" || typeof window.matchMedia !== "function") return () => {};
  const mql = window.matchMedia("(min-width: 768px)");
  mql.addEventListener("change", callback);
  return () => mql.removeEventListener("change", callback);
};

const getMediaSnapshot = () =>
  typeof window !== "undefined" && typeof window.matchMedia === "function"
    ? window.innerWidth >= 768
    : false;

export function HeaderGamificationChips({
  streakDays,
  isActiveToday,
  coins,
  levelProgress,
  usePortal = true,
}: HeaderGamificationChipsProps) {
  const format = useFormatter();
  const t = useTranslations("home.gamification");
  const levelTitle = levelProgress
    ? levelProgress.progressPercent === null
      ? t("levelTitle", { level: levelProgress.level })
      : t("levelTitleWithProgress", {
          level: levelProgress.level,
          next: levelProgress.level + 1,
          percent: Math.floor(levelProgress.progressPercent),
        })
    : "";
  const todaySlot = useSyncExternalStore(
    todayHeaderSlot.subscribe,
    todayHeaderSlot.getSnapshot,
    getServerSlot,
  );
  const appSlot = useSyncExternalStore(
    appHeaderSlot.subscribe,
    appHeaderSlot.getSnapshot,
    getServerSlot,
  );
  const isDesktop = useSyncExternalStore(subscribeMedia, getMediaSnapshot, () => false);

  if (streakDays == null && coins == null && !levelProgress) return null;
  const content = (
    <div className="flex items-center gap-2">
      {/* Level Chip */}
      {levelProgress ? (
        <Link
          href="/profile"
          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold tracking-tight bg-indigo-500/10 text-indigo-600 border border-indigo-500/20 shadow-xs hover:bg-indigo-500/15 transition-colors"
          title={levelTitle}
          aria-label={levelTitle}
        >
          <Zap aria-hidden="true" size={13} className="text-indigo-500 fill-indigo-500" />
          <span>{t("level", { level: levelProgress.level })}</span>
        </Link>
      ) : null}

      {streakDays != null && (
        <div
          className={cn(
            "inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold tracking-tight transition-all",
            isActiveToday
              ? "bg-amber-500/10 text-amber-600 border border-amber-500/20 shadow-xs"
              : "bg-neutral-100 text-neutral-600 border border-neutral-200",
          )}
          title={`${streakDays} days streak`}
          aria-label={`${streakDays} days streak`}
        >
          <Flame
            size={14}
            className={cn(
              "transition-colors",
              isActiveToday ? "text-amber-500 fill-amber-500" : "text-neutral-400",
            )}
          />
          <span>{streakDays}</span>
        </div>
      )}
      {coins != null && (
        <div
          className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold tracking-tight bg-yellow-500/10 text-yellow-700 border border-yellow-500/20 shadow-xs"
          title={`${format.number(coins)} FitCoins`}
          aria-label={`${format.number(coins)} FitCoins`}
        >
          <span aria-hidden="true" className="text-xs leading-none">
            🪙
          </span>
          <span>{format.number(coins)}</span>
        </div>
      )}
    </div>
  );

  if (!usePortal) {
    return content;
  }

  const portalTarget = isDesktop ? (todaySlot ?? appSlot) : (appSlot ?? todaySlot);
  return portalTarget ? createPortal(content, portalTarget) : null;
}
