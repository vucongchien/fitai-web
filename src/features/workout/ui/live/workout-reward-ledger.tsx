"use client";

import { Coins, Wallet, Zap } from "lucide-react";
import { useTranslations } from "next-intl";

import type { WorkoutCompletionRewards } from "@/features/gamification/server/get-workout-completion-rewards";

import { RewardCount } from "./reward-count";
import { WorkoutRewardFlight } from "./workout-reward-flight";

import styles from "./workout-completion-rewards.module.css";

type RewardsPresentation = {
  rewards: WorkoutCompletionRewards | null | undefined;
  animate: boolean;
};

export function WorkoutRewardTargets({ rewards, animate }: RewardsPresentation) {
  const t = useTranslations("live.rewards");
  const progress = rewards?.xpProgress;
  const balance = rewards?.walletBalance ?? null;
  const coins = rewards?.coins ?? 0;

  return (
    <div aria-label={t("destinationsAria")} className={styles.targets} role="group">
      <div className={styles.destination} data-kind="xp">
        <span className={styles.receiver} data-reward-target="xp">
          <Zap aria-hidden="true" size={16} />
        </span>
        <span className={styles.destinationCopy}>
          <span>{progress ? `Level ${progress.level}` : "XP progress"}</span>
          {progress ? (
            <progress
              aria-label={t("xpProgressAria")}
              max={100}
              value={progress.percent}
            />
          ) : null}
        </span>
      </div>
      <div className={styles.destination} data-kind="coins">
        <span className={styles.receiver} data-reward-target="coins">
          <Wallet aria-hidden="true" size={16} />
        </span>
        <span className={styles.destinationCopy}>
          <span>
            {t("fitCoinWallet")}
          </span>
          {balance === null ? null : (
            <strong>
              <span className="sr-only">{t("balanceAfter")} </span>
              <RewardCount
                delay={1_030}
                duration={animate && coins > 0 ? 430 : 0}
                from={Math.max(0, balance - coins)}
                value={balance}
              />
            </strong>
          )}
        </span>
      </div>
    </div>
  );
}

function RewardTile({
  amount,
  animate,
  kind,
}: {
  amount: number | null;
  animate: boolean;
  kind: "xp" | "coins";
}) {
  const isXp = kind === "xp";
  const Icon = isXp ? Zap : Coins;
  const hasReward = (amount ?? 0) > 0;
  const transfer = animate && hasReward;

  return (
    <div className={styles.rewardTile} data-kind={kind} data-transfer={transfer || undefined}>
      <dt>
        <span className={styles.origin} data-reward-origin={kind}>
          <Icon aria-hidden="true" size={17} />
        </span>
        {isXp ? "Workout XP" : "FitCoins"}
      </dt>
      <dd className={styles.amount}>
        <RewardCount
          delay={isXp ? 90 : 180}
          duration={transfer ? 960 : 0}
          prefix={hasReward ? "+" : ""}
          value={amount}
        />
        {transfer ? <WorkoutRewardFlight kind={kind} /> : null}
      </dd>
      {amount === 0 ? (
        <dd className={styles.note}>{isXp ? "No XP earned" : "Daily reward already earned"}</dd>
      ) : null}
    </div>
  );
}

export function WorkoutRewardLedger({ rewards, animate }: RewardsPresentation) {
  return (
    <dl aria-live="polite" className={styles.ledger}>
      <RewardTile amount={rewards?.xp ?? null} animate={animate} kind="xp" />
      <RewardTile amount={rewards?.coins ?? null} animate={animate} kind="coins" />
    </dl>
  );
}
