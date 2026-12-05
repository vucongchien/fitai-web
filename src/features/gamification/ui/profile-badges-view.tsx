"use client";

import { Award } from "lucide-react";
import { useTranslations } from "next-intl";

import { PageHeader } from "@/shared/ui/page-header";

import type { BadgeItemVM } from "../model/gamification.types";
import { AchievementProgress, AchievementRow } from "./achievement-row";

interface ProfileBadgesViewProps {
  badges: BadgeItemVM[];
  totalUnlocked: number;
  totalAvailable: number;
}

export function ProfileBadgesView({
  badges,
  totalUnlocked,
  totalAvailable,
}: ProfileBadgesViewProps) {
  const t = useTranslations("profile.achievements");

  return (
    <div className="min-h-screen bg-surface pb-20">
      <PageHeader title={t("title")} fallbackHref="/profile" />

      <main className="mx-auto max-w-[560px] space-y-5 px-4 pt-6">
        <div className="space-y-3.5 px-1">
          <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
            <h2 className="font-display text-xl leading-tight font-bold tracking-tight text-ink">
              {t("allTitle")}
            </h2>
            <p className="text-sm font-medium text-graphite tabular-nums">
              {t("unlockedCount", { unlocked: totalUnlocked, total: totalAvailable })}
            </p>
          </div>
          {totalAvailable > 0 ? (
            <AchievementProgress
              label={t("title")}
              current={totalUnlocked}
              target={totalAvailable}
            />
          ) : null}
        </div>

        {badges.length === 0 ? (
          <div className="rounded-2xl border border-neutral-200 p-8 text-center">
            <Award className="mx-auto mb-3 size-8 text-graphite" aria-hidden="true" />
            <h3 className="text-base font-bold text-ink">{t("emptyTitle")}</h3>
            <p className="mx-auto mt-1 max-w-[320px] text-sm text-graphite">
              {t("emptyPageSubtitle")}
            </p>
          </div>
        ) : (
          <ul
            role="list"
            className="divide-y divide-neutral-200 overflow-hidden rounded-2xl border border-neutral-200"
          >
            {badges.map((badge) => (
              <AchievementRow key={badge.badgeCode} badge={badge} />
            ))}
          </ul>
        )}
      </main>
    </div>
  );
}
