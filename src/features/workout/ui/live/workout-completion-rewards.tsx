"use client";

import { useQuery } from "@tanstack/react-query";
import { ArrowLeft, ArrowRight } from "lucide-react";
import { useTranslations } from "next-intl";
import Link from "next/link";
import { useState } from "react";
import { preload } from "react-dom";

import { getWorkoutCompletionRewards } from "@/features/gamification/server/get-workout-completion-rewards";
import { WorkoutMascot } from "@/features/workout/ui/live/workout-mascot";
import { workoutSprites } from "@/shared/mascots/sprites";
import { Button, buttonVariants } from "@/shared/ui/button";
import { PageTransition } from "@/shared/ui/page-transition";
import { NAV_BACK } from "@/shared/ui/transition-types";

import { RewardCount } from "./reward-count";
import { WorkoutRewardLedger, WorkoutRewardTargets } from "./workout-reward-ledger";

import styles from "./workout-completion-rewards.module.css";

const RECHECK_LIMIT = 4;
const RECHECK_INTERVAL_MS = 1_500;
type RewardsScreen = { view: "rewards" | "review" } | { view: "streak"; days: number };

function focusHeading(heading: HTMLHeadingElement | null) {
  heading?.focus();
}

function RewardsHomeLink() {
  const t = useTranslations("live.rewardsUi");
  return (
    <Link className={buttonVariants({ size: "large", variant: "primary" })} href="/home">
      {t("backToHome")}
    </Link>
  );
}

function StreakScreen({ days, goBack }: { days: number; goBack: () => void }) {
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
        <RewardsHomeLink />
      </main>
    </PageTransition>
  );
}

export function WorkoutCompletionRewards({ sessionId }: { sessionId: string }) {
  const t = useTranslations("live.rewardsUi");
  const [screen, setScreen] = useState<RewardsScreen>({ view: "rewards" });
  const { data, isFetching, isPending, isError, refetch } = useQuery({
    queryKey: ["workout-completion-rewards", sessionId],
    queryFn: () => getWorkoutCompletionRewards(sessionId),
    gcTime: 0,
    retry: false,
    refetchOnMount: "always",
    refetchOnReconnect: false,
    refetchInterval: ({ state }) => {
      const rewards = state.data;
      const pending = rewards && Object.values(rewards).includes(null);
      return pending && state.dataUpdateCount < RECHECK_LIMIT ? RECHECK_INTERVAL_MS : false;
    },
  });

  const xp = data?.xp ?? null;
  const coins = data?.coins ?? null;
  const streakDays = data?.streakExtended === true ? data.streakDays : null;
  const hasMissingReward = xp === null || coins === null;
  const animate = screen.view === "rewards";

  if (streakDays !== null) {
    preload(workoutSprites.streak, { as: "image", fetchPriority: "low" });
  }

  if (screen.view === "streak") {
    return <StreakScreen days={screen.days} goBack={() => setScreen({ view: "review" })} />;
  }

  return (
    <PageTransition className={styles.page}>
      <main className={styles.content} data-reward-scene>
        <header className={styles.topbar}>
          <Link
            aria-label={t("backToSummary")}
            className="summary-back"
            href={`/workouts/live/${encodeURIComponent(sessionId)}/summary`}
            transitionTypes={NAV_BACK}
          >
            <ArrowLeft aria-hidden="true" size={20} />
          </Link>
          <WorkoutRewardTargets animate={animate} rewards={data} />
        </header>

        <header className={styles.hero}>
          <WorkoutMascot moment="reward" />
          <h1 ref={screen.view === "review" ? focusHeading : undefined} tabIndex={-1}>
            {t("title")}
          </h1>
        </header>

        <div>
          <WorkoutRewardLedger animate={animate} rewards={data} />
          {hasMissingReward ? (
            <div className={styles.status}>
              <p role="status">
                {isPending
                  ? "Checking workout rewards…"
                  : isError || !data
                    ? "Workout rewards could not be verified."
                    : "Some workout rewards are still syncing."}
              </p>
              {!isPending ? (
                <Button
                  disabled={isFetching}
                  onClick={() => void refetch()}
                  type="button"
                  variant="quiet"
                >
                  {t("checkAgain")}
                </Button>
              ) : null}
            </div>
          ) : null}
        </div>

        {streakDays !== null ? (
          <Button
            onClick={() => setScreen({ view: "streak", days: streakDays })}
            size="large"
            type="button"
          >
            {t("continue")} <ArrowRight aria-hidden="true" size={18} />
          </Button>
        ) : (
          <RewardsHomeLink />
        )}
      </main>
    </PageTransition>
  );
}
