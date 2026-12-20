"use client";

import { AlertCircle, Clock, LoaderCircle, RotateCcw } from "lucide-react";
import { useTranslations } from "next-intl";
import Image from "next/image";
import Link from "next/link";

import {
  computeRelativeLaneProgress,
  formatChallengeScore,
  isActiveSoloMatch,
  resolveMatchOutcome,
  resolveParticipants,
  type MatchOutcome,
} from "@/features/solo-match/domain/match-state";
import type {
  SoloChallengeType,
  SoloMatchSummary,
  SoloParticipant,
} from "@/features/solo-match/model/solo-match.types";
import type { SoloMatchResultPageData } from "@/features/solo-match/server/get-challenge-page-data";
import { notificationMascots } from "@/shared/mascots/notifications";
import { buttonVariants } from "@/shared/ui/button";
import { NAV_BACK, NAV_FORWARD } from "@/shared/ui/transition-types";

import { RefreshPendingResult } from "./refresh-pending-result";
import { ShareChallengeResult } from "./share-challenge-result";
import { SoloVictoryMascot } from "./solo-victory-mascot";

import styles from "./challenge-result-view.module.css";

function describeOutcome(
  outcome: MatchOutcome,
  opponent: SoloParticipant | null,
  status: SoloMatchSummary["status"],
): { title: string; description?: string } {
  switch (outcome) {
    case "win":
      return {
        title: "Victory!",
        description:
          status === "FORFEITED" || opponent?.result === "FORFEITED"
            ? `You were awarded the win after ${opponent?.displayName || "your opponent"} left the match early.`
            : undefined,
      };
    case "draw":
      return { title: "Draw match" };
    case "loss":
      return { title: "Defeat" };
    case "forfeited":
      return { title: "Match forfeited" };
    case "cancelled":
      return {
        title: "Match cancelled",
        description: "The match ended before a final score was recorded.",
      };
    default:
      return { title: "Match complete", description: "The match ended without a recorded winner." };
  }
}

function recordedScore(participant: SoloParticipant | null): number | null {
  const value = participant?.scoreValue;
  return value !== undefined && Number.isFinite(value) ? Math.max(0, Math.round(value)) : null;
}

function formatElapsedTime(match: SoloMatchSummary): string | null {
  const elapsed = Date.parse(match.endedAtIso ?? "") - Date.parse(match.startedAtIso ?? "");
  return Number.isFinite(elapsed) && elapsed >= 0
    ? formatChallengeScore(elapsed / 1000, "DURATION")
    : null;
}

function ScoreLane({
  side,
  participant,
  score,
  percent,
  challengeType,
  status,
}: {
  side: "me" | "opponent";
  participant: SoloParticipant | null;
  score: number | null;
  percent?: number;
  challengeType: SoloChallengeType;
  status?: string;
}) {
  const challenge = useTranslations("challenge");
  const name =
    side === "me"
      ? challenge("matched.you")
      : participant?.displayName || challenge("matched.opponent");
  const form = status && score === null ? undefined : participant?.formScore;

  return (
    <div className={styles.lane} data-side={side}>
      <h3 className={styles.athlete}>{name}</h3>
      {score !== null || !status ? (
        <p
          className={styles.score}
          data-missing={score === null || undefined}
          data-testid={`result-${side === "me" ? "my" : "opponent"}-score`}
        >
          {score === null ? "Unavailable" : formatChallengeScore(score, challengeType)}
        </p>
      ) : null}
      {status ? <p className={styles.form}>{status}</p> : null}
      {percent !== undefined ? (
        <div aria-hidden="true" className={styles.track}>
          <span style={{ width: `${percent}%` }} />
        </div>
      ) : null}
      {form !== undefined && Number.isFinite(form) && form >= 0 && form <= 100 ? (
        <p className={styles.form}>
          {challenge("resultPage.form")}{" "}
          <span className={styles.formScore}>{Math.round(form)}%</span>
        </p>
      ) : null}
    </div>
  );
}

interface ScoreLaneSummary {
  participant: SoloParticipant | null;
  score: number | null;
  percent?: number;
  status?: string;
}

function ChallengeScoreLanes({
  challengeType,
  player,
  opponent,
}: {
  challengeType: SoloChallengeType;
  player: ScoreLaneSummary;
  opponent: ScoreLaneSummary;
}) {
  const t = useTranslations("challenge.resultPage");
  return (
    <div className={styles.lanes}>
      <ScoreLane {...player} challengeType={challengeType} side="me" />
      <span aria-hidden="true" className={styles.versus}>
        {t("vs")}
      </span>
      <ScoreLane {...opponent} challengeType={challengeType} side="opponent" />
    </div>
  );
}

function getRecordedChallengeResult(match: SoloMatchSummary, currentUserId: string) {
  const { me, opponent } = resolveParticipants(match, currentUserId);
  const outcome = resolveMatchOutcome(match, currentUserId);
  const { title, description } = describeOutcome(outcome, opponent, match.status);
  const myScore = recordedScore(me);
  const opponentScore = recordedScore(opponent);
  const shareCaption = [
    `${match.exerciseName} · FITAI Solo Challenge`,
    title,
    myScore === null ? "" : `My score: ${formatChallengeScore(myScore, match.challengeType)}`,
    opponentScore === null
      ? ""
      : `Opponent’s score: ${formatChallengeScore(opponentScore, match.challengeType)}`,
  ]
    .filter(Boolean)
    .join("\n");
  return {
    me,
    opponent,
    outcome,
    title,
    description,
    myScore,
    opponentScore,
    shareCaption,
    elapsed: formatElapsedTime(match),
  };
}

function ChallengeResultActions({ shareCaption }: { shareCaption: string }) {
  const t = useTranslations("challenge.resultPage");
  return (
    <div className={styles.actions}>
      <Link
        className={buttonVariants({ size: "large", variant: "primary" })}
        data-testid="play-again-link"
        href="/challenge"
        prefetch={false}
        transitionTypes={NAV_FORWARD}
      >
        <RotateCcw aria-hidden="true" size={17} />
        {t("playAgain")}
      </Link>
      <ShareChallengeResult caption={shareCaption} />
    </div>
  );
}

function ResultNotice({
  title,
  description,
  action,
  icon: Icon,
}: {
  title: string;
  description: string;
  action: { href: string; label: string };
  icon: typeof Clock;
}) {
  return (
    <article className={styles.page}>
      <header className={styles.hero}>
        <span aria-hidden="true" className={styles.statusIcon}>
          <Icon size={28} />
        </span>
        <h1 data-testid="match-outcome-badge">{title}</h1>
        <p className={styles.description}>{description}</p>
      </header>
      <div className={styles.actions}>
        <Link
          className={buttonVariants({ size: "large", variant: "primary" })}
          data-testid="play-again-link"
          href={action.href}
          prefetch={false}
          transitionTypes={NAV_FORWARD}
        >
          {action.label}
        </Link>
      </div>
    </article>
  );
}

export function ChallengeResultView({ currentUserId, match, loadError }: SoloMatchResultPageData) {
  const t = useTranslations("challenge.resultPage");
  const challenge = useTranslations("challenge");
  if (loadError === "temporary") {
    return (
      <>
        <RefreshPendingResult />
        <ResultNotice
          action={{ href: "/challenge", label: challenge("arenaPage.backToChallenge") }}
          description={t("retrying")}
          icon={Clock}
          title={t("pending")}
        />
      </>
    );
  }
  if (!match) {
    return (
      <ResultNotice
        action={{ href: "/challenge", label: challenge("result.returnToLobby") }}
        description={challenge("result.unavailableDescription")}
        icon={AlertCircle}
        title={t("unavailable")}
      />
    );
  }

  if (match.status === "CANCELLED") {
    return (
      <ResultNotice
        action={{ href: "/challenge", label: "Find another match" }}
        description="The match ended before a final score was recorded."
        icon={Clock}
        title={t("cancelled")}
      />
    );
  }

  const result = isActiveSoloMatch(match) ? null : getRecordedChallengeResult(match, currentUserId);
  const { me, opponent } = result ?? resolveParticipants(match, currentUserId);
  const inProgress = match.status === "IN_PROGRESS";
  const title =
    result?.title ??
    (inProgress && me?.isCompleted && opponent
      ? opponent.isCompleted
        ? challenge("matched.finalizingResult")
        : challenge("matched.waitingForOpponent")
      : t("pending"));
  const lanes =
    result && result.myScore !== null && result.opponentScore !== null
      ? computeRelativeLaneProgress(result.myScore, result.opponentScore)
      : null;

  function pendingLane(participant: SoloParticipant | null): ScoreLaneSummary {
    const submitted = inProgress && participant?.isCompleted;
    return {
      participant,
      score: submitted ? recordedScore(participant) : null,
      status: submitted
        ? challenge("matched.scoreSubmitted")
        : inProgress && participant
          ? challenge("history.inProgress")
          : t("pending"),
    };
  }

  return (
    <article className={styles.page}>
      {!result ? <RefreshPendingResult /> : null}
      <header
        className={styles.hero}
        data-outcome={result?.outcome ?? "pending"}
        aria-live="polite"
        aria-atomic="true"
      >
        <div aria-hidden="true" className={styles.scene}>
          {result?.outcome === "win" ? (
            <SoloVictoryMascot key={match.matchId} />
          ) : (
            <Image
              alt=""
              className={`${styles.mascot} pointer-events-none select-none`}
              draggable={false}
              fetchPriority="high"
              height={224}
              loading="eager"
              src={notificationMascots.duel}
              unoptimized
              width={224}
            />
          )}
        </div>
        <h1 data-testid="match-outcome-badge">{title}</h1>
        <p className={styles.exercise}>
          {match.exerciseName} ·{" "}
          {match.challengeType === "DURATION" ? t("holdChallenge") : t("repChallenge")}
        </p>
        {!result ? (
          <p className={styles.description}>
            <LoaderCircle
              aria-hidden="true"
              size={16}
              className="me-2 inline-block motion-safe:animate-spin"
            />
            {t("automaticUpdate")}
          </p>
        ) : result.description ? (
          <p className={styles.description}>{result.description}</p>
        ) : null}
      </header>

      <section aria-label={t("summary")} className={styles.section}>
        <h2>{t("summary")}</h2>
        <div className={styles.matchup}>
          {result?.elapsed ? (
            <dl className={styles.elapsed}>
              <dt>{t("matchTime")}</dt>
              <dd>{result.elapsed}</dd>
            </dl>
          ) : null}
          <ChallengeScoreLanes
            challengeType={match.challengeType}
            player={
              result
                ? { participant: me, percent: lanes?.myPercent, score: result.myScore }
                : pendingLane(me)
            }
            opponent={
              result
                ? {
                    participant: opponent,
                    percent: lanes?.opponentPercent,
                    score: result.opponentScore,
                  }
                : pendingLane(opponent)
            }
          />
        </div>
      </section>

      {result ? (
        <ChallengeResultActions shareCaption={result.shareCaption} />
      ) : (
        <div className={styles.actions}>
          <Link
            className={buttonVariants({ size: "large", variant: "secondary" })}
            href="/challenge"
            prefetch={false}
            transitionTypes={NAV_BACK}
          >
            {challenge("arenaPage.backToChallenge")}
          </Link>
        </div>
      )}
    </article>
  );
}
