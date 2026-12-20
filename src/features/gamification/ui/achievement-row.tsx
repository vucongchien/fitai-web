import {
  Award,
  BicepsFlexed,
  CalendarCheck,
  Check,
  Crown,
  Dumbbell,
  Flame,
  Infinity as InfinityIcon,
  Lock,
  Mountain,
  Shield,
  TrendingUp,
  Trophy,
  Zap,
} from "lucide-react";
import Image from "next/image";

import type { BadgeItemVM } from "../model/gamification.types";

import styles from "./achievement-row.module.css";

const streakIcons: Readonly<Partial<Record<number, typeof Flame>>> = {
  7: Flame,
  14: CalendarCheck,
  30: Shield,
  50: InfinityIcon,
  100: Trophy,
  365: Crown,
};

const levelIcons: Readonly<Partial<Record<number, typeof Award>>> = {
  10: TrendingUp,
  25: BicepsFlexed,
  50: Award,
  100: Mountain,
};

function getBadgeArtwork({ badgeCode, category }: BadgeItemVM) {
  const milestone = Number(badgeCode.match(/\d+/u)?.[0]);
  const identity = `${badgeCode}_${category}`.toUpperCase();

  if (identity.includes("STREAK")) {
    return { family: "streak", Icon: streakIcons[milestone] ?? Flame };
  }
  if (/(?:^|_)(?:LEVEL|XP)(?:_|$)/u.test(identity)) {
    return { family: "level", Icon: levelIcons[milestone] ?? TrendingUp };
  }
  if (/(?:^|_)PR(?:_|$)|PERSONAL_RECORD/u.test(identity)) {
    return { family: "record", Icon: Zap };
  }
  if (identity.includes("WORKOUT")) {
    return { family: "workout", Icon: Dumbbell };
  }

  return { family: "general", Icon: Award };
}

function AchievementArtwork({ badge }: { badge: BadgeItemVM }) {
  const { family, Icon } = getBadgeArtwork(badge);
  const StateIcon = badge.isUnlocked ? Check : Lock;

  return (
    <div className={styles.artwork} data-family={family} aria-hidden="true">
      {badge.iconUrl ? (
        <Image
          src={badge.iconUrl}
          alt=""
          width={52}
          height={52}
          className="object-contain"
          unoptimized
        />
      ) : (
        <div className={styles.medal}>
          <span className={styles.rim} />
          <span className={styles.face}>
            <Icon size={25} strokeWidth={2.1} />
          </span>
        </div>
      )}
      <span className={styles.stateMark}>
        <StateIcon size={11} strokeWidth={2.5} />
      </span>
    </div>
  );
}

export function AchievementProgress({
  label,
  current,
  target,
}: {
  label: string;
  current: number;
  target: number;
}) {
  const max = Math.max(1, target);
  const value = Math.max(0, Math.min(current, max));

  return <progress className={styles.progress} aria-label={label} value={value} max={max} />;
}

export function AchievementRow({ badge }: { badge: BadgeItemVM }) {
  return (
    <li
      className={`${styles.row} grid grid-cols-[auto_minmax(0,1fr)] items-center gap-3 px-3 py-3.5 sm:gap-4 sm:px-5`}
      data-state={badge.isUnlocked ? "unlocked" : "locked"}
    >
      <AchievementArtwork badge={badge} />
      <div className="min-w-0">
        <h3
          className="min-w-0 text-base leading-tight font-bold text-ink wrap-break-word"
          aria-label={`${badge.name} (${badge.isUnlocked ? "Unlocked" : "Locked"})`}
        >
          {badge.name}
        </h3>
        {badge.description ? (
          <p className="mt-1 text-sm leading-snug text-graphite">{badge.description}</p>
        ) : null}
      </div>
    </li>
  );
}
