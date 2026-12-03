"use client";

import { useQuery } from "@tanstack/react-query";
import { ArrowLeft, Coins, Flame, Zap } from "lucide-react";
import Link from "next/link";

import { getWorkoutCompletionRewards } from "@/features/gamification/server/get-workout-completion-rewards";
import { WorkoutMascot } from "@/features/workout/ui/live/workout-mascot";
import { Button, buttonVariants } from "@/shared/ui/button";
import { PageTransition } from "@/shared/ui/page-transition";
import { NAV_BACK } from "@/shared/ui/transition-types";

import styles from "./workout-completion-rewards.module.css";

const RECHECK_LIMIT = 4;
const RECHECK_INTERVAL_MS = 1_500;
const numberFormat = new Intl.NumberFormat("en-US");

function earnedAmount(amount: number | null) {
  if (amount === null) return "—";
  return amount > 0 ? `+${numberFormat.format(amount)}` : "0";
}

export function WorkoutCompletionRewards({ sessionId }: { sessionId: string }) {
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
  const streakDays = data?.streakDays ?? null;
  const hasMissingReward = xp === null || coins === null || streakDays === null;

  return (
    <PageTransition className={styles.page}>
      <main className={styles.content}>
        <Link
          aria-label="Back to workout summary"
          className="summary-back"
          href={`/workouts/live/${encodeURIComponent(sessionId)}/summary`}
          transitionTypes={NAV_BACK}
        >
          <ArrowLeft aria-hidden="true" size={20} />
        </Link>

        <header className={styles.hero}>
          <WorkoutMascot moment="reward" />
          <h1>Workout rewards</h1>
        </header>

        <div>
          <dl aria-live="polite" className={styles.metrics}>
            <div>
              <dt>
                <Zap aria-hidden="true" size={16} /> Workout XP
              </dt>
              <dd>{earnedAmount(xp)}</dd>
              {xp === 0 ? <dd className={styles.note}>No XP earned</dd> : null}
            </div>
            <div>
              <dt>
                <Coins aria-hidden="true" size={16} /> FitCoins
              </dt>
              <dd>{earnedAmount(coins)}</dd>
              {coins === 0 ? <dd className={styles.note}>Daily reward already earned</dd> : null}
            </div>
            <div>
              <dt>
                <Flame aria-hidden="true" size={16} /> Day streak
              </dt>
              <dd>{streakDays === null ? "—" : numberFormat.format(streakDays)}</dd>
            </div>
          </dl>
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
                  Check again
                </Button>
              ) : null}
            </div>
          ) : null}
        </div>

        <Link className={buttonVariants({ size: "large", variant: "primary" })} href="/home">
          Back to Home
        </Link>
      </main>
    </PageTransition>
  );
}
