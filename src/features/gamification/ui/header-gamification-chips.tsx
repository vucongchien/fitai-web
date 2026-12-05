"use client";

import { Coins, Flame } from "lucide-react";
import Link from "next/link";
import { useSyncExternalStore } from "react";
import { createPortal } from "react-dom";

import type { AppLocale } from "@/shared/i18n/config";
import { cn } from "@/shared/lib/cn";

import { useHomeShopSummary } from "../model/use-home-shop-summary";

interface HeaderGamificationChipsProps {
  streakDays: number;
  isActiveToday: boolean;
  coins: number;
  usePortal?: boolean;
  locale?: AppLocale;
}

const emptySubscribe = () => () => {};
const useMounted = () =>
  useSyncExternalStore(
    emptySubscribe,
    () => true,
    () => false,
  );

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
  usePortal = true,
  locale = "en",
}: HeaderGamificationChipsProps) {
  const mounted = useMounted();
  const isDesktop = useSyncExternalStore(subscribeMedia, getMediaSnapshot, () => false);
  const { streak: liveStreak, balance: liveBalance } = useHomeShopSummary();

  const days = liveStreak?.currentStreak ?? streakDays;
  const activeToday = liveStreak?.isActiveToday ?? isActiveToday;
  const balance = (liveBalance ?? coins).toLocaleString(locale);
  const streakLabel = liveStreak?.dayClosingPending
    ? locale === "vi"
      ? "Đang đồng bộ chuỗi"
      : "Syncing streak"
    : days === 0 && liveStreak && liveStreak.longestStreak > 0
      ? locale === "vi"
        ? "Chuỗi đã kết thúc"
        : "Streak ended"
      : locale === "vi"
        ? `Chuỗi ${days} ngày`
        : `${days} days streak`;
  const showStreakStatus =
    liveStreak?.dayClosingPending || (days === 0 && liveStreak && liveStreak.longestStreak > 0);
  const shopLabel = locale === "vi" ? "Mở cửa hàng FitCoins" : "Open FitCoins Shop";

  const content = (
    <div className="flex items-center gap-2">
      {/* Streak Chip */}
      <div
        className={cn(
          "inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold tracking-tight transition-all",
          activeToday
            ? "bg-amber-500/10 text-amber-600 border border-amber-500/20 shadow-xs"
            : "bg-neutral-100 text-neutral-600 border border-neutral-200",
        )}
        title={streakLabel}
        aria-label={streakLabel}
      >
        <Flame
          size={14}
          className={cn(
            "transition-colors",
            activeToday ? "text-amber-500 fill-amber-500" : "text-neutral-400",
          )}
        />
        <span>{showStreakStatus ? streakLabel : days}</span>
      </div>

      {/* FitCoins Chip */}
      <Link
        href="/shop"
        className="inline-flex min-h-8 items-center gap-1.5 rounded-full border border-yellow-500/20 bg-yellow-500/10 px-2.5 py-1 text-xs font-semibold tracking-tight text-yellow-700 hover:bg-yellow-500/20"
        title={shopLabel}
        aria-label={`${shopLabel} · ${balance} FitCoins`}
      >
        <Coins size={14} aria-hidden="true" />
        <span>{balance}</span>
      </Link>
    </div>
  );

  if (!usePortal) {
    return content;
  }

  if (!mounted) {
    return null;
  }

  const portalTarget = isDesktop
    ? document.querySelector("#today-header-badges") ||
      document.querySelector("#app-header-gamification")
    : document.querySelector("#app-header-gamification") ||
      document.querySelector("#today-header-badges");

  if (!portalTarget) {
    return null;
  }

  return createPortal(content, portalTarget);
}
