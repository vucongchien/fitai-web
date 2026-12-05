"use client";

import { ArrowRight, Clock, Dumbbell, Swords } from "lucide-react";
import { useTranslations } from "next-intl";
import Link, { useLinkStatus } from "next/link";
import { useCallback } from "react";

import { useAvatarAppearances } from "@/features/gamification/model/use-avatar-appearances";
import { FramedAvatar } from "@/features/gamification/ui/framed-avatar";
import {
  CHECKIN_WINDOW_SECONDS,
  getSubmittedSoloParticipant,
  resolveParticipants,
} from "@/features/solo-match/domain/match-state";
import { preloadDuelModel } from "@/features/solo-match/model/preload-duel-inference";
import type { SoloMatchSummary } from "@/features/solo-match/model/solo-match.types";
import { LeaveMatchButton } from "@/features/solo-match/ui/leave-match-button";
import { NAV_FORWARD } from "@/shared/ui/transition-types";

interface ChallengeMatchedCardProps {
  currentUserId: string;
  match: SoloMatchSummary;
  remainingReadySeconds: number;
  onLeave?: () => Promise<string | null>;
}

function ArenaLinkLabel({ children }: { children: string }) {
  const t = useTranslations("challenge.matched");
  const { pending } = useLinkStatus();
  return <span aria-live="polite">{pending ? t("openingArena") : children}</span>;
}

export function ChallengeMatchedCard({
  currentUserId,
  match,
  remainingReadySeconds,
  onLeave,
}: ChallengeMatchedCardProps) {
  const t = useTranslations("challenge.matched");
  const { me, opponent } = resolveParticipants(match, currentUserId);
  const appearances = useAvatarAppearances([me?.userId, opponent?.userId]);
  const isInProgress = match.status === "IN_PROGRESS";
  const hasSubmitted = isInProgress && Boolean(getSubmittedSoloParticipant(match, currentUserId));
  const { exerciseId } = match;
  const preloadModelOnMount = useCallback(
    (card: HTMLElement | null) => {
      if (card && exerciseId && !hasSubmitted) {
        void preloadDuelModel(exerciseId).catch(() => undefined);
      }
    },
    [exerciseId, hasSubmitted],
  );
  const progressRatio = Math.max(
    0,
    Math.min(
      100,
      Math.round((remainingReadySeconds / (match.checkInSeconds ?? CHECKIN_WINDOW_SECONDS)) * 100),
    ),
  );

  return (
    <section
      ref={preloadModelOnMount}
      aria-live="assertive"
      className="rounded-2xl border border-neutral-200/90 bg-white p-4 sm:p-6 shadow-xs"
    >
      {/* Top Status & Timer */}
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <span className="inline-flex items-center gap-1.5 rounded-full bg-[var(--color-action-soft)] px-3 py-1 text-xs font-bold tracking-wider text-[var(--color-action)] uppercase">
          <Swords aria-hidden="true" size={13} />
          {hasSubmitted
            ? t("scoreSubmitted")
            : isInProgress
              ? t("matchInProgress")
              : t("opponentMatched")}
        </span>

        {!isInProgress ? (
          <div className="inline-flex items-center gap-1.5 rounded-full bg-neutral-50 px-3 py-1 text-xs font-bold text-[var(--color-text)] border border-neutral-100">
            <Clock aria-hidden="true" className="text-[var(--color-action)]" size={13} />
            <span>{t("checkinLabel")}</span>
            <span
              className="text-sm font-extrabold text-[var(--color-action)] tabular-nums"
              data-testid="checkin-countdown"
            >
              {remainingReadySeconds}s
            </span>
          </div>
        ) : (
          <span className="inline-flex items-center gap-1.5 rounded-full bg-[var(--color-action-soft)] px-3 py-1 text-xs font-bold text-[var(--color-action)]">
            {hasSubmitted
              ? opponent?.isCompleted
                ? t("finalizingResult")
                : t("waitingForOpponent")
              : t("liveArenaOpen")}
          </span>
        )}
      </div>

      {/* Selected Exercise Banner */}
      <div className="mt-4 flex items-center justify-between rounded-xl border border-neutral-200/80 bg-neutral-50/70 p-3 sm:p-3.5">
        <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
          <div className="flex h-10 w-10 sm:h-11 sm:w-11 shrink-0 items-center justify-center rounded-xl bg-[var(--color-action)] text-white">
            <Dumbbell aria-hidden="true" size={18} />
          </div>
          <div className="min-w-0">
            <p className="text-[10px] sm:text-[11px] font-bold tracking-wider text-[var(--color-text-muted)] uppercase">
              {t("assignedChallenge")}
            </p>
            <h3 className="truncate text-base sm:text-lg font-bold text-[var(--color-text)]">
              {match.exerciseName}
            </h3>
          </div>
        </div>
        <span className="shrink-0 rounded-full border border-neutral-200 bg-white px-2.5 py-1 text-[11px] sm:text-xs font-bold text-[var(--color-action)]">
          {match.challengeType === "DURATION" ? t("enduranceHold") : t("maxReps")}
        </span>
      </div>

      {/* Head-to-Head Players */}
      <div className="mt-4 grid grid-cols-2 gap-2.5 sm:gap-3">
        <div className="flex flex-col items-center rounded-xl border border-[var(--color-border)] bg-[var(--color-action-soft)]/50 p-3 sm:p-4 text-center">
          <FramedAvatar
            name={me?.displayName || t("you")}
            src={me?.avatarUrl}
            size="medium"
            frameKey={me ? appearances.get(me.userId.toLowerCase())?.frameKey : undefined}
          />
          <p className="mt-2 truncate max-w-full text-xs sm:text-sm font-bold text-[var(--color-action)]">
            {me?.displayName || t("you")}
          </p>
          <span className="mt-0.5 text-[10px] sm:text-[11px] font-semibold text-neutral-500">
            {t("challenger")}
          </span>
        </div>

        <div className="flex flex-col items-center rounded-xl border border-neutral-200/80 bg-neutral-50/50 p-3 sm:p-4 text-center">
          <FramedAvatar
            name={opponent?.displayName || t("opponent")}
            src={opponent?.avatarUrl}
            size="medium"
            frameKey={
              opponent ? appearances.get(opponent.userId.toLowerCase())?.frameKey : undefined
            }
          />
          <p className="mt-2 truncate max-w-full text-xs sm:text-sm font-bold text-[var(--color-text)]">
            {opponent?.displayName || t("opponent")}
          </p>
          <span className="mt-0.5 text-[10px] sm:text-[11px] font-semibold text-[var(--color-text-muted)]">
            {t("rival")}
          </span>
        </div>
      </div>

      {/* Check-in progress */}
      {!isInProgress ? (
        <div className="mt-4">
          <div className="h-1.5 w-full overflow-hidden rounded-full bg-[var(--color-surface-subtle)]">
            <div
              className="h-full rounded-full bg-[var(--color-action)] transition-all duration-300 motion-reduce:transition-none"
              style={{ width: `${progressRatio}%` }}
            />
          </div>
          <p className="mt-1.5 text-center text-[11px] sm:text-xs text-[var(--color-text-muted)]">
            {t("checkinHint")}
          </p>
        </div>
      ) : null}

      {/* Primary Action CTA */}
      <div className="mt-5">
        <Link
          className="flex h-12 sm:h-13 w-full items-center justify-center gap-2 rounded-xl bg-[var(--color-action)] px-6 text-sm sm:text-base font-bold text-white shadow-xs transition-all hover:bg-[var(--color-action-hover)] active:scale-[0.985] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-action)]"
          data-testid="enter-arena-link"
          href={`/challenge/${match.matchId}`}
          prefetch={false}
          transitionTypes={NAV_FORWARD}
        >
          <ArenaLinkLabel>
            {hasSubmitted ? t("watchDuel") : isInProgress ? t("resumeLiveDuel") : t("enterArena")}
          </ArenaLinkLabel>
          <ArrowRight aria-hidden="true" size={18} />
        </Link>
        {!isInProgress && onLeave ? (
          <div className="mt-3">
            <LeaveMatchButton onLeave={onLeave} />
          </div>
        ) : null}
      </div>
    </section>
  );
}
