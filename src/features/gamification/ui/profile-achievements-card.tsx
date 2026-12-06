"use client";

import { Award, ChevronRight } from "lucide-react";
import { useTranslations } from "next-intl";
import Link from "next/link";

import type { BadgeItemVM } from "../model/gamification.types";
import { AchievementRow } from "./achievement-row";

interface ProfileAchievementsCardProps {
  badges: BadgeItemVM[];
  totalUnlocked?: number;
  totalAvailable?: number;
}

export function ProfileAchievementsCard({ badges }: ProfileAchievementsCardProps) {
  const t = useTranslations("profile.achievements");

  return (
    <div className="w-full">
      <h2 className="mb-3 px-1 font-display text-xl font-bold tracking-tight text-ink">
        {t("title")}
      </h2>

      <div className="overflow-hidden rounded-2xl border border-neutral-200 bg-surface">
        {badges.length === 0 ? (
          <div className="px-4 py-8 text-center">
            <Award className="mx-auto mb-2 size-8 text-graphite" aria-hidden="true" />
            <p className="text-sm font-semibold text-ink">{t("emptyTitle")}</p>
            <p className="mt-0.5 text-sm text-graphite">{t("emptyCardSubtitle")}</p>
          </div>
        ) : (
          <ul role="list" className="divide-y divide-neutral-200">
            {badges.slice(0, 3).map((badge) => (
              <AchievementRow key={badge.badgeCode} badge={badge} />
            ))}
          </ul>
        )}

        <Link
          href="/profile/badges"
          className="flex min-h-12 items-center justify-between border-t border-neutral-200 px-5 py-3 text-sm font-bold text-ink transition-colors hover:bg-neutral-50 focus-visible:-outline-offset-4 motion-reduce:transition-none"
        >
          {t("viewAll")}
          <ChevronRight className="size-5 text-graphite" aria-hidden="true" />
        </Link>
      </div>
    </div>
  );
}
