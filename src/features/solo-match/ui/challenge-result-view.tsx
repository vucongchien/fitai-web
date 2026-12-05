import { AlertCircle, Clock, RotateCcw } from "lucide-react";
import Image from "next/image";
import Link from "next/link";

import {
  AvatarAppearanceScope,
  SyncedFramedAvatar,
} from "@/features/gamification/ui/synced-framed-avatar";
import {
  computeRelativeLaneProgress,
  formatChallengeScore,
  resolveMatchOutcome,
  resolveParticipants,
  type MatchOutcome,
} from "@/features/solo-match/domain/match-state";
import type {
  SoloChallengeType,
  SoloMatchSummary,
  SoloParticipant,
} from "@/features/solo-match/model/solo-match.types";
import { buttonVariants } from "@/shared/ui/button";
import { NAV_FORWARD } from "@/shared/ui/transition-types";

import { RefreshPendingResult } from "./refresh-pending-result";
import { ShareChallengeResult } from "./share-challenge-result";
import { SoloVictoryMascot } from "./solo-victory-mascot";

import styles from "./challenge-result-view.module.css";

export interface ChallengeResultViewProps {
  currentUserId: string;
  match: SoloMatchSummary | null;
}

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
  const name = side === "me" ? "You" : participant?.displayName || "Opponent";
  const form = participant?.formScore;

  return (
    <div className={styles.lane} data-side={side}>
      <h3 className={styles.athlete}>
        {participant ? (
          <SyncedFramedAvatar
            userId={participant.userId}
            name={participant.displayName || name}
            src={participant.avatarUrl}
            size="compact"
          />
        ) : null}
        <span>{name}</span>
      </h3>
      <p
        className={styles.score}
        data-missing={score === null || undefined}
        data-testid={`result-${side === "me" ? "my" : "opponent"}-score`}
      >
        {score === null ? "Unavailable" : formatChallengeScore(score, challengeType)}
      </p>
      {status ? <p className={styles.form}>{status}</p> : null}
      {percent !== undefined ? (
        <div aria-hidden="true" className={styles.track}>
          <span style={{ width: `${percent}%` }} />
        </div>
      ) : null}
      {form !== undefined && Number.isFinite(form) && form >= 0 && form <= 100 ? (
        <p className={styles.form}>
          Form <span className={styles.formScore}>{Math.round(form)}%</span>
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

export function ChallengeScoreLanes({
  challengeType,
  player,
  opponent,
}: {
  challengeType: SoloChallengeType;
  player: ScoreLaneSummary;
  opponent: ScoreLaneSummary;
}) {
  return (
    <AvatarAppearanceScope userIds={[player.participant?.userId, opponent.participant?.userId]}>
      <div className={styles.lanes}>
        <ScoreLane {...player} challengeType={challengeType} side="me" />
        <span aria-hidden="true" className={styles.versus}>
          vs
        </span>
        <ScoreLane {...opponent} challengeType={challengeType} side="opponent" />
      </div>
    </AvatarAppearanceScope>
  );
}

export function getRecordedChallengeResult(match: SoloMatchSummary, currentUserId: string) {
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

export function ChallengeResultActions({ shareCaption }: { shareCaption?: string }) {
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
        Play again
      </Link>
      {shareCaption ? <ShareChallengeResult caption={shareCaption} /> : null}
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

export function ChallengeResultView({ currentUserId, match }: ChallengeResultViewProps) {
  if (!match) {
    return (
      <ResultNotice
        action={{ href: "/challenge", label: "Return to Solo Challenge" }}
        description="The record for this challenge could not be found or has expired."
        icon={AlertCircle}
        title="Match record unavailable"
      />
    );
  }

  if (match.status === "PENDING_READY" || match.status === "IN_PROGRESS") {
    return (
      <>
        <RefreshPendingResult />
        <ResultNotice
          action={{ href: "/challenge", label: "Back to Solo Challenge" }}
          description="The match is still in progress or the result is being recorded. This page updates automatically."
          icon={Clock}
          title="Result pending"
        />
      </>
    );
  }

  if (match.status === "CANCELLED") {
    return (
      <ResultNotice
        action={{ href: "/challenge", label: "Find another match" }}
        description="The match ended before a final score was recorded."
        icon={Clock}
        title="Match cancelled"
      />
    );
  }

  const {
    description,
    elapsed,
    me,
    myScore,
    opponent,
    opponentScore,
    outcome,
    shareCaption,
    title,
  } = getRecordedChallengeResult(match, currentUserId);
  const lanes =
    myScore !== null && opponentScore !== null
      ? computeRelativeLaneProgress(myScore, opponentScore)
      : null;
  const isHold = match.challengeType === "DURATION";
  const isVictory = outcome === "win";

  return (
    <article className={styles.page}>
      <header className={styles.hero} data-outcome={outcome}>
        <div aria-hidden="true" className={styles.scene}>
          {isVictory ? (
            <SoloVictoryMascot key={match.matchId} />
          ) : (
            <Image
              alt=""
              className={styles.mascot}
              height={224}
              loading="eager"
              src="/images/notification-mascots/duel.webp"
              unoptimized
              width={224}
            />
          )}
        </div>
        <h1 data-testid="match-outcome-badge">{title}</h1>
        <p className={styles.exercise}>
          {match.exerciseName} · {isHold ? "Hold challenge" : "Rep challenge"}
        </p>
        {description ? <p className={styles.description}>{description}</p> : null}
      </header>

      <section aria-label="Match summary" className={styles.section}>
        <h2>Match summary</h2>
        <div className={styles.matchup}>
          {elapsed ? (
            <dl className={styles.elapsed}>
              <dt>Match time</dt>
              <dd>{elapsed}</dd>
            </dl>
          ) : null}
          <ChallengeScoreLanes
            challengeType={match.challengeType}
            player={{ participant: me, percent: lanes?.myPercent, score: myScore }}
            opponent={{
              participant: opponent,
              percent: lanes?.opponentPercent,
              score: opponentScore,
            }}
          />
        </div>
      </section>

      <ChallengeResultActions shareCaption={shareCaption} />
    </article>
  );
}
