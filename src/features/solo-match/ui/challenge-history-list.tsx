"use client";

import { ChevronRight, History, Trophy } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";

import {
  isActiveSoloMatch,
  type MatchOutcome,
  resolveMatchOutcome,
  resolveParticipants,
} from "@/features/solo-match/domain/match-state";
import type {
  SoloChallengeType,
  SoloMatchSummary,
} from "@/features/solo-match/model/solo-match.types";
import { ChallengeResultLink } from "@/features/solo-match/ui/challenge-result-link";
import { NAV_FORWARD } from "@/shared/ui/transition-types";

interface ChallengeHistoryListProps {
  currentUserId: string;
  matches: SoloMatchSummary[];
}

const MUTED = "bg-neutral-100 text-[var(--color-text-muted)] border border-neutral-200/80";
const NEUTRAL = "bg-neutral-100 text-[var(--color-text)] border border-neutral-200";

type OutcomeLabelKey = "cancelled" | "draw" | "victory" | "defeat" | "forfeited" | "completed";

const OUTCOME_BADGES: Record<MatchOutcome, { className: string; labelKey: OutcomeLabelKey }> = {
  cancelled: { className: MUTED, labelKey: "cancelled" },
  draw: { className: NEUTRAL, labelKey: "draw" },
  win: {
    className:
      "bg-[var(--color-action-soft)] text-[var(--color-action)] border border-[var(--color-border)]",
    labelKey: "victory",
  },
  loss: {
    className:
      "bg-[var(--color-danger-soft)] text-[var(--color-danger)] border border-[var(--color-border)]",
    labelKey: "defeat",
  },
  forfeited: { className: MUTED, labelKey: "forfeited" },
  completed: { className: NEUTRAL, labelKey: "completed" },
};

const IN_PROGRESS_CLASS =
  "bg-[var(--color-action-soft)] text-[var(--color-action)] border border-[var(--color-action)]/25";

export function ChallengeHistoryList({ currentUserId, matches }: ChallengeHistoryListProps) {
  const t = useTranslations("challenge");
  const locale = useLocale();

  const formatScore = (value: number, challengeType: SoloChallengeType) => {
    const rounded = Math.max(0, Math.round(value));
    if (challengeType === "DURATION") {
      const minutes = Math.floor(rounded / 60);
      const seconds = rounded % 60;
      return minutes > 0
        ? t("score.minutesSeconds", {
            minutes: String(minutes),
            seconds: String(seconds).padStart(2, "0"),
          })
        : t("score.seconds", { seconds: String(seconds) });
    }
    return t("score.reps", { count: rounded, value: String(rounded) });
  };

  if (matches.length === 0) {
    return (
      <div className="py-6 text-center">
        <div className="mx-auto flex h-10 w-10 items-center justify-center rounded-full bg-neutral-50 text-[var(--color-text-muted)]">
          <History aria-hidden="true" size={18} />
        </div>
        <h3 className="mt-2 text-sm font-bold text-[var(--color-text)]">
          {t("history.emptyTitle")}
        </h3>
        <p className="mt-0.5 text-xs text-[var(--color-text-muted)]">
          {t("history.emptyDescription")}
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-2">
      {matches.map((match) => {
        const { me, opponent } = resolveParticipants(match, currentUserId);
        const isActive = isActiveSoloMatch(match);
        const outcome = resolveMatchOutcome(match, currentUserId);
        const badge = isActive
          ? { className: IN_PROGRESS_CLASS, labelKey: "inProgress" as const }
          : OUTCOME_BADGES[outcome];
        const scoreText = (player: typeof me) =>
          isActive && !player?.isCompleted
            ? t("history.playing")
            : formatScore(player?.scoreValue ?? 0, match.challengeType);
        const myScoreText = scoreText(me);
        const oppScoreText = scoreText(opponent);
        const dateLabel = match.endedAtIso || match.startedAtIso;

        return (
          <ChallengeResultLink
            className="group flex items-center justify-between gap-3.5 rounded-xl border border-neutral-200/90 bg-neutral-50/70 p-3.5 transition-all hover:bg-white hover:border-[var(--color-border)] hover:shadow-xs active:scale-[0.99] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-action)] cursor-pointer"
            currentUserId={currentUserId}
            match={match}
            key={match.matchId}
            transitionTypes={NAV_FORWARD}
          >
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2">
                <span
                  className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-bold ${badge.className}`}
                >
                  {!isActive && outcome === "win" ? <Trophy aria-hidden="true" size={10} /> : null}
                  {t(`history.${badge.labelKey}`)}
                </span>
                <span className="truncate text-sm font-bold text-[var(--color-text)]">
                  {match.exerciseName}
                </span>
                {dateLabel ? (
                  <span className="text-xs text-[var(--color-text-muted)]">
                    ·{" "}
                    {new Date(dateLabel).toLocaleDateString(locale, {
                      day: "numeric",
                      month: "short",
                    })}
                  </span>
                ) : null}
              </div>

              <p className="mt-1 text-xs text-[var(--color-text-muted)]">
                {t("history.vs")}{" "}
                <strong className="font-semibold text-[var(--color-text)]">
                  {opponent?.displayName || t("history.challengerFallback")}
                </strong>
              </p>
            </div>

            <div className="flex items-center gap-3 shrink-0">
              <div className="text-right tabular-nums">
                <div className="text-sm font-bold text-[var(--color-text)]">{myScoreText}</div>
                <div className="text-[11px] text-[var(--color-text-muted)]">
                  {t("history.oppScore", { score: oppScoreText })}
                </div>
              </div>
              <ChevronRight
                aria-hidden="true"
                className="text-[var(--color-text-muted)] transition-transform duration-200 group-hover:translate-x-0.5 group-hover:text-[var(--color-action)]"
                size={16}
              />
            </div>
          </ChallengeResultLink>
        );
      })}
    </div>
  );
}
