"use client";

import Link from "next/link";
import { useTranslations } from "next-intl";
import { useCallback, useId } from "react";

import { resolveParticipants } from "@/features/solo-match/domain/match-state";
import type { SoloMatchSummary } from "@/features/solo-match/model/solo-match.types";
import type { SoloDuelLiveState } from "@/features/solo-match/model/use-solo-duel";
import {
  ChallengeResultActions,
  ChallengeScoreLanes,
  getRecordedChallengeResult,
} from "@/features/solo-match/ui/challenge-result-view";
import { buttonVariants } from "@/shared/ui/button";
import { NAV_BACK } from "@/shared/ui/transition-types";

import styles from "./challenge-result-view.module.css";

interface DuelSummaryProps {
  currentUserId: string;
  liveState: SoloDuelLiveState;
  match: SoloMatchSummary;
  recordedResult?: SoloMatchSummary | null;
}

export function DuelSummary({ currentUserId, liveState, match, recordedResult }: DuelSummaryProps) {
  const tResult = useTranslations("challenge.resultPage");
  const tArena = useTranslations("challenge.arenaPage");
  const headingId = useId();
  const focusSummary = useCallback((section: HTMLElement | null) => {
    section?.focus({ preventScroll: true });
  }, []);
  const result = recordedResult ? getRecordedChallengeResult(recordedResult, currentUserId) : null;
  const { me, opponent } = result ?? resolveParticipants(match, currentUserId);
  const opponentSubmitted =
    liveState.opponentStatus === "SPECTATING" || liveState.opponentStatus === "COMPLETED";
  const finalizing = liveState.isSettling || opponentSubmitted;
  const showSubmissionStatus = !result && !liveState.isSettling;
  const title = result?.title ?? (finalizing ? "Finalizing result" : "Score submitted");
  const description = result
    ? result.description
    : finalizing
      ? "Waiting for the official result."
      : "Waiting for your opponent to finish…";

  return (
    <section
      aria-labelledby={headingId}
      className={`live-screen__coach ${styles.arenaSummary}`}
      data-testid="duel-summary"
      ref={focusSummary}
      tabIndex={-1}
    >
      <header aria-live="polite" aria-atomic="true" className={styles.arenaSummaryHeader}>
        <h2 id={headingId}>{title}</h2>
        {description ? <p className={styles.description}>{description}</p> : null}
      </header>
      {recordedResult?.status === "CANCELLED" ? null : (
        <div className={styles.arenaSummaryScores}>
          <ChallengeScoreLanes
            challengeType={match.challengeType}
            player={{
              participant: me,
              score: result ? result.myScore : liveState.myValue,
              status: showSubmissionStatus ? "Submitted" : undefined,
            }}
            opponent={{
              participant: opponent,
              score: result ? result.opponentScore : liveState.opponentValue,
              status: showSubmissionStatus
                ? opponentSubmitted
                  ? "Submitted"
                  : "In progress"
                : undefined,
            }}
          />
          {result?.elapsed ? (
            <dl className={styles.arenaDuration}>
              <dt>{tResult("matchTime")}</dt>
              <dd>{result.elapsed}</dd>
            </dl>
          ) : null}
        </div>
      )}
      {result ? (
        <ChallengeResultActions
          shareCaption={recordedResult?.status === "CANCELLED" ? undefined : result.shareCaption}
        />
      ) : (
        <div className={styles.actions}>
          <Link
            className={buttonVariants({ size: "large", variant: "secondary" })}
            href="/challenge"
            prefetch={false}
            transitionTypes={NAV_BACK}
          >
            {tArena("backToChallenge")}
          </Link>
        </div>
      )}
    </section>
  );
}
