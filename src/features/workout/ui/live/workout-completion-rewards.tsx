"use client";

import { useQuery } from "@tanstack/react-query";
import { ArrowLeft } from "lucide-react";
import { useTranslations } from "next-intl";
import Link from "next/link";
import { useState } from "react";
import { preload } from "react-dom";

import {
  getWorkoutCompletionRewards,
  type WorkoutCompletionRewards as Rewards,
} from "@/features/gamification/server/get-workout-completion-rewards";
import {
  rememberCelebratedWorkout,
  wasWorkoutCelebrated,
} from "@/features/workout/model/celebrated-workouts";
import { WorkoutMascot } from "@/features/workout/ui/live/workout-mascot";
import { notificationMascots } from "@/shared/mascots/notifications";
import { workoutSprites } from "@/shared/mascots/sprites";
import { badgeAnnouncements } from "@/shared/push/badge-announcements";
import { Button, buttonVariants } from "@/shared/ui/button";
import { PageTransition } from "@/shared/ui/page-transition";
import { NAV_BACK } from "@/shared/ui/transition-types";

import {
  CelebrationContinueButton,
  WorkoutCelebrationScreen,
  type WorkoutCelebration,
} from "./workout-celebration-screen";
import { WorkoutPushOffer } from "./workout-push-offer";
import { WorkoutRewardLedger, WorkoutRewardTargets } from "./workout-reward-ledger";

import styles from "./workout-completion-rewards.module.css";

const RECHECK_LIMIT = 4;
const RECHECK_INTERVAL_MS = 1_500;
type RewardsScreen =
  | { view: "rewards" | "review" }
  | { view: "celebration"; celebration: WorkoutCelebration };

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

const CELEBRATION_ORDER = ["level", "badges", "streak"] as const;

function celebrationsFor(
  rewards: Rewards | null | undefined,
  alreadyCelebrated: boolean,
): WorkoutCelebration[] {
  if (!rewards) return [];
  const { levelUp, newBadges, streakDays, streakExtended } = rewards;
  return [
    ...(levelUp && !alreadyCelebrated ? [{ kind: "level" as const, level: levelUp }] : []),
    ...(newBadges?.length && !alreadyCelebrated
      ? [{ badges: newBadges, kind: "badges" as const }]
      : []),
    ...(streakExtended && streakDays !== null
      ? [{ days: streakDays, kind: "streak" as const }]
      : []),
  ];
}

async function loadRewards(sessionId: string): Promise<Rewards | null> {
  const rewards = await getWorkoutCompletionRewards(sessionId);
  if (!rewards?.newBadges) return rewards;
  return {
    ...rewards,
    newBadges: rewards.newBadges.filter(({ badgeCode }) =>
      badgeAnnouncements.claim(badgeCode, `rewards:${sessionId}`),
    ),
  };
}

export function WorkoutCompletionRewards({ sessionId }: { sessionId: string }) {
  const t = useTranslations("live.rewardsUi");
  const [screen, setScreen] = useState<RewardsScreen>({ view: "rewards" });
  const [alreadyCelebrated] = useState(() => wasWorkoutCelebrated(sessionId));
  const { data, isFetching, isPending, isError, refetch } = useQuery({
    queryKey: ["workout-completion-rewards", sessionId],
    queryFn: () => loadRewards(sessionId),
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
  const celebrations = celebrationsFor(data, alreadyCelebrated);
  const hasMissingReward = xp === null || coins === null;
  const animate = screen.view === "rewards";

  for (const { kind } of celebrations) {
    preload(kind === "streak" ? workoutSprites.streak : notificationMascots.achievement, {
      as: "image",
      fetchPriority: "low",
    });
  }

  if (screen.view === "celebration") {
    const { celebration } = screen;
    const position = CELEBRATION_ORDER.indexOf(celebration.kind);
    // Read from live rewards: the streak can sync after the first screen opened.
    const following = celebrations.find(({ kind }) => CELEBRATION_ORDER.indexOf(kind) > position);
    return (
      <WorkoutCelebrationScreen
        celebration={celebration}
        goBack={() => setScreen({ view: "review" })}
        key={celebration.kind}
      >
        {following ? (
          <CelebrationContinueButton
            onClick={() => setScreen({ celebration: following, view: "celebration" })}
          />
        ) : (
          <>
            <WorkoutPushOffer />
            <RewardsHomeLink />
          </>
        )}
      </WorkoutCelebrationScreen>
    );
  }

  const startCelebrations = () => {
    rememberCelebratedWorkout(sessionId);
    setScreen({ celebration: celebrations[0], view: "celebration" });
  };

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

        {celebrations.length > 0 ? (
          <CelebrationContinueButton onClick={startCelebrations} />
        ) : (
          <>
            {data && !hasMissingReward ? <WorkoutPushOffer /> : null}
            <RewardsHomeLink />
          </>
        )}
      </main>
    </PageTransition>
  );
}
