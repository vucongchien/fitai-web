"use client";

import { ArrowLeft, ArrowRight } from "lucide-react";
import { useTranslations } from "next-intl";
import Image from "next/image";
import type { ReactNode } from "react";

import type { BadgeItemVM } from "@/features/gamification/model/gamification.types";
import { AchievementRow } from "@/features/gamification/ui/achievement-row";
import { WorkoutMascot } from "@/features/workout/ui/live/workout-mascot";
import { notificationMascots } from "@/shared/mascots/notifications";
import { Button } from "@/shared/ui/button";
import { PageTransition } from "@/shared/ui/page-transition";

import { RewardCount } from "./reward-count";

import styles from "./workout-completion-rewards.module.css";

export type WorkoutCelebration =
  | { kind: "level"; level: number }
  | { kind: "badges"; badges: BadgeItemVM[] }
  | { kind: "streak"; days: number };

function focusHeading(heading: HTMLHeadingElement | null) {
  heading?.focus();
}

function AchievementMascot() {
  return (
    <Image
      alt=""
      className={`${styles.achievementMascot} pointer-events-none select-none`}
      draggable={false}
      height={176}
      loading="eager"
      src={notificationMascots.achievement}
      unoptimized
      width={176}
    />
  );
}

function CelebrationHero({ celebration }: { celebration: WorkoutCelebration }) {
  const t = useTranslations("live.rewardsUi");

  if (celebration.kind === "level") {
    return (
      <header className={styles.hero}>
        <AchievementMascot />
        <h1 ref={focusHeading} tabIndex={-1}>
          {t("levelUp")}
        </h1>
        <p className={styles.levelReached}>{t("levelReached", { level: celebration.level })}</p>
      </header>
    );
  }

  if (celebration.kind === "badges") {
    return (
      <>
        <header className={styles.hero}>
          <AchievementMascot />
          <h1 ref={focusHeading} tabIndex={-1}>
            {t("newBadges", { count: celebration.badges.length })}
          </h1>
        </header>
        <ul className={styles.badges}>
          {celebration.badges.map((badge) => (
            <AchievementRow badge={badge} key={badge.badgeCode} />
          ))}
        </ul>
      </>
    );
  }

  const { days } = celebration;
  return (
    <header className={`${styles.hero} ${styles.streakHero}`}>
      <WorkoutMascot moment="streak" />
      <h1 ref={focusHeading} tabIndex={-1}>
        {t("streakExtended")}
      </h1>
      <p className={styles.streakTotal}>
        <strong>
          <RewardCount from={days - 1} value={days} delay={470} duration={520} />
        </strong>
        <span>{t("daysInARow")}</span>
      </p>
    </header>
  );
}

export function CelebrationContinueButton({ onClick }: { onClick: () => void }) {
  const t = useTranslations("live.rewardsUi");
  return (
    <Button onClick={onClick} size="large" type="button">
      {t("continue")} <ArrowRight aria-hidden="true" size={18} />
    </Button>
  );
}

export function WorkoutCelebrationScreen({
  celebration,
  children,
  goBack,
}: {
  celebration: WorkoutCelebration;
  children: ReactNode;
  goBack: () => void;
}) {
  const t = useTranslations("live.rewardsUi");
  return (
    <PageTransition className={styles.page}>
      <main className={styles.content}>
        <Button
          aria-label={t("backToRewards")}
          className={styles.back}
          onClick={goBack}
          size="icon"
          type="button"
          variant="quiet"
        >
          <ArrowLeft aria-hidden="true" size={20} />
        </Button>
        <CelebrationHero celebration={celebration} />
        {children}
      </main>
    </PageTransition>
  );
}
