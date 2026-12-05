"use client";

import { useTranslations } from "next-intl";

import { cn } from "@/shared/lib/cn";

/** Same look as the FitCoins chip in the header, text only. */
export function CoinRewardChip({ amount, className }: { amount: number; className?: string }) {
  const t = useTranslations("live.rewards");
  return (
    <span
      className={cn(
        "inline-flex shrink-0 items-center rounded-full border border-yellow-500/20 bg-yellow-500/10 px-2 py-0.5 text-xs font-semibold tracking-tight text-yellow-700",
        className,
      )}
    >
      +{amount} {t("fitCoinWallet")}
    </span>
  );
}
