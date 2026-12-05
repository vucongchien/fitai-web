"use client";

import { AlertCircle, CheckCircle2, Flag, HelpCircle, ShieldAlert, Swords } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";

import {
  DEFAULT_SOLO_CEILING_SECONDS,
  formatSecondsClock,
  resolveParticipants,
} from "@/features/solo-match/domain/match-state";
import type { SoloMatchSummary } from "@/features/solo-match/model/solo-match.types";
import { useSoloDuel } from "@/features/solo-match/model/use-solo-duel";
import { DuelGameplay } from "@/features/solo-match/ui/duel-gameplay";
import { DuelSummary } from "@/features/solo-match/ui/duel-summary";
import { DuelVersusHud } from "@/features/solo-match/ui/duel-versus-hud";
import { DuelWaitingNotice } from "@/features/solo-match/ui/duel-waiting-notice";
import type { CoachingStyle } from "@/features/workout/model/live-session.types";
import { CountdownRing } from "@/features/workout/ui/live/countdown-ring";
import { InstructionsSheet } from "@/features/workout/ui/live/instructions-sheet";
import { SessionHeader } from "@/features/workout/ui/live/session-header";
import type { HeaderAction } from "@/features/workout/ui/live/session-header";
import { Equipment } from "@/shared/api/gen/contracts/supporting/exercise/v1/message/taxonomy_pb";
import { DEFAULT_LOCALE, isAppLocale } from "@/shared/i18n/config";
import { Button } from "@/shared/ui/button";
import { NAV_BACK } from "@/shared/ui/transition-types";

export interface DuelArenaViewProps {
  /** The coach refused this exercise (e.g. an active injury): show why instead of the duel. */
  blockedReason?: string;
  coachingStyle?: CoachingStyle;
  currentUserId: string;
  dialogueEngineUrl?: string;
  match: SoloMatchSummary | null;
  onnxPoseUrl?: string;
  onnxReidUrl?: string;
  planId?: string;
  recommendedCameraAngle: string;
}

export function DuelArenaView({
  blockedReason,
  coachingStyle,
  currentUserId,
  dialogueEngineUrl,
  match,
  onnxPoseUrl,
  onnxReidUrl,
  planId,
  recommendedCameraAngle,
}: DuelArenaViewProps) {
  const t = useTranslations("challenge.arenaPage");
  const router = useRouter();
  const rawLocale = useLocale();
  const activeLocale = isAppLocale(rawLocale) ? rawLocale : DEFAULT_LOCALE;
  const [confirmForfeit, setConfirmForfeit] = useState(false);
  const [isAligned, setIsAligned] = useState(false);
  const [guideOpen, setGuideOpen] = useState(false);

  const {
    camera,
    checkInExpired,
    checkInSeconds,
    forfeitMatch,
    leaveMatch,
    liveState,
    opponentLeft,
    pose,
    recordedResult,
    retryCamera,
    submitScore,
  } = useSoloDuel({
    coachingStyle,
    currentUserId,
    dialogueEngineUrl,
    locale: activeLocale,
    // A blocked duel never starts the camera or the referee.
    match: blockedReason ? null : match,
    onnxPoseUrl,
    onnxReidUrl,
    planId,
    recommendedCameraAngle,
  });
  const connection = liveState.connectionPhase;
  const connectionNotice =
    connection === "error" ||
    (!liveState.hasStarted && (connection === "connecting" || connection === "reconnecting"))
      ? connection
      : null;
  const waitingNoticeState = opponentLeft
    ? "left"
    : checkInExpired
      ? "expired"
      : (connectionNotice ??
        (!liveState.hasStarted && liveState.myStatus === "WAITING" ? "waiting" : null));
  const waiting = waitingNoticeState !== null;
  const leaveFreely = waiting && !liveState.hasStarted;

  async function handleLeave() {
    const error = await leaveMatch();
    if (!error) router.push("/challenge");
    return error;
  }

  const headerActions: HeaderAction[] = useMemo(
    () => [
      {
        icon: <HelpCircle aria-hidden="true" size={19} />,
        key: "guide",
        label: "Exercise Guide",
        onClick: () => setGuideOpen(true),
      },
    ],
    [],
  );

  if (match && blockedReason) {
    return (
      <div className="min-h-screen bg-white px-5 pt-6 pb-12 sm:px-7">
        <div className="mx-auto max-w-[640px] rounded-[20px] border border-neutral-200 bg-white p-6 sm:p-8 text-center">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-[var(--color-action-soft)] text-[var(--color-action)]">
            <ShieldAlert aria-hidden="true" size={24} />
          </div>
          <h1 className="mt-4 text-xl font-bold text-[var(--color-text)]">
            {t("cannotStart")}
          </h1>
          <p className="mt-2 text-sm text-[var(--color-text-muted)]">{blockedReason}</p>
          <div className="mt-6 flex justify-center">
            <Link
              className="inline-flex h-12 items-center justify-center gap-2 rounded-[12px] bg-[var(--color-action)] px-6 text-sm font-bold text-white transition-colors hover:opacity-90"
              href="/challenge"
              transitionTypes={NAV_BACK}
            >
              <Swords aria-hidden="true" size={17} />
              {t("returnLobby")}
            </Link>
          </div>
        </div>
      </div>
    );
  }

  if (!match) {
    return (
      <div className="min-h-screen bg-white px-5 pt-6 pb-12 sm:px-7">
        <div className="mx-auto max-w-[640px] rounded-[20px] border border-neutral-200 bg-white p-6 sm:p-8 text-center">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-[var(--color-action-soft)] text-[var(--color-action)]">
            <AlertCircle aria-hidden="true" size={24} />
          </div>
          <h1 className="mt-4 text-xl font-bold text-[var(--color-text)]">
            {t("notFound")}
          </h1>
          <p className="mt-2 text-sm text-[var(--color-text-muted)]">
            {t("notFoundDescription")}
          </p>
          <div className="mt-6 flex justify-center">
            <Link
              className="inline-flex h-12 items-center justify-center gap-2 rounded-[12px] bg-[var(--color-action)] px-6 text-sm font-bold text-white transition-colors hover:opacity-90"
              href="/challenge"
              transitionTypes={NAV_BACK}
            >
              <Swords aria-hidden="true" size={17} />
              {t("returnLobby")}
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const { me, opponent } = resolveParticipants(match, currentUserId);
  const myDisplayName = me?.displayName || "You";
  const opponentDisplayName = opponent?.displayName || "Challenger";
  const showSummary =
    Boolean(recordedResult) ||
    liveState.isSettling ||
    liveState.myStatus === "SPECTATING" ||
    liveState.myStatus === "COMPLETED";
  const requestPending = liveState.finishRequest?.phase === "pending";
  const submitting = requestPending && liveState.finishRequest?.action === "submit";
  const forfeiting = requestPending && liveState.finishRequest?.action === "forfeit";

  const totalCeiling =
    match.ceilingSeconds && match.ceilingSeconds > 0
      ? match.ceilingSeconds
      : DEFAULT_SOLO_CEILING_SECONDS;
  const ceilingProgress = Math.max(
    0,
    Math.min(1, liveState.remainingCeilingSeconds / totalCeiling),
  );

  return (
    <div
      className="live-screen live-screen--duel"
      data-camera-active={!showSummary && !waiting}
      data-spectating={showSummary}
      data-waiting={!showSummary && waiting}
    >
      {/* Universal Session Header with Form Guide action button */}
      <SessionHeader
        actions={waiting || showSummary ? [] : headerActions}
        onBack={() => {
          if (leaveFreely || showSummary) router.push("/challenge");
          else if (!requestPending) setConfirmForfeit(true);
        }}
        title={match.exerciseName}
      />

      {/* Row 2: Top Arena Scoreboard Strip (OUTSIDE and ABOVE Camera Stage) */}
      {!showSummary && !waiting ? (
        <div className="w-full pt-1 pb-1">
          <DuelVersusHud
            challengeType={match.challengeType}
            connectionPhase={liveState.connectionPhase}
            currentAngle={liveState.currentAngle}
            myDisplayName={myDisplayName}
            myStatus={liveState.myStatus}
            myValue={liveState.myValue}
            myXp={me?.xp ?? 0}
            opponentDisplayName={opponentDisplayName}
            opponentStatus={liveState.opponentStatus}
            opponentValue={liveState.opponentValue}
            opponentXp={opponent?.xp ?? 0}
          />
        </div>
      ) : null}

      {waitingNoticeState && !showSummary ? (
        <DuelWaitingNotice
          player={myDisplayName}
          opponent={opponentDisplayName}
          seconds={checkInSeconds}
          state={
            !checkInExpired && (camera.state === "denied" || camera.state === "unavailable")
              ? "camera"
              : waitingNoticeState
          }
          onRetry={retryCamera}
          onLeave={liveState.hasStarted ? undefined : handleLeave}
        />
      ) : null}

      {showSummary ? (
        <DuelSummary
          currentUserId={currentUserId}
          liveState={liveState}
          match={match}
          recordedResult={recordedResult}
        />
      ) : (
        <DuelGameplay
          camera={camera}
          isAligned={isAligned}
          liveState={liveState}
          match={match}
          onAligned={() => setIsAligned(true)}
          pose={pose}
          recommendedCameraAngle={recommendedCameraAngle}
          waiting={waiting}
        />
      )}

      {!showSummary && liveState.finishRequest?.phase === "unconfirmed" ? (
        <p className="px-4 text-center text-sm text-red-700" role="alert">
          {liveState.finishRequest.action === "forfeit"
            ? "Your forfeit hasn’t been confirmed yet. Try again."
            : "Your score hasn’t been confirmed yet. Try submitting again."}
        </p>
      ) : null}
      {!showSummary ? (
        <footer className="live-screen__footer">
          {waiting && !checkInExpired ? (
            <Link
              href="/challenge"
              className="col-span-3 mx-auto inline-flex min-h-12 items-center px-4 text-sm font-semibold"
            >
              {t("backToChallenge")}
            </Link>
          ) : !waiting ? (
            <>
              {/* Left: Forfeit secondary action with pepper-grey border */}
              <button
                aria-label={forfeiting ? "Forfeiting match" : "Forfeit match"}
                className="flex h-12 min-w-0 sm:min-w-[4.5rem] items-center justify-center gap-1 sm:gap-1.5 rounded-xl border border-neutral-300 bg-white/95 px-3 sm:px-4 text-xs font-bold text-neutral-600 shadow-xs transition-all hover:bg-neutral-50 hover:text-neutral-900 active:scale-95 cursor-pointer justify-self-start whitespace-nowrap"
                data-testid="open-forfeit-modal-button"
                disabled={requestPending || liveState.isSettling || liveState.matchEnded}
                onClick={() => setConfirmForfeit(true)}
                type="button"
              >
                <Flag aria-hidden="true" size={15} />
                <span>{forfeiting ? "Forfeiting…" : "Forfeit"}</span>
              </button>

              {/* Center: CountdownRing for Ceiling Timer (Ticking second-by-second) */}
              <div data-testid="duel-ceiling-timer">
                <CountdownRing
                  display={
                    connection === "connecting"
                      ? "--:--"
                      : formatSecondsClock(liveState.remainingCeilingSeconds)
                  }
                  label={t("ceilingCountdown")}
                  progress={ceilingProgress}
                  tone="action"
                />
              </div>

              {/* Right: Submit Score primary action (Vibrant Relay Blue) */}
              <button
                aria-label={submitting ? "Submitting score" : "Submit Score"}
                className="flex h-12 min-w-0 sm:min-w-[5rem] items-center justify-center gap-1 sm:gap-1.5 rounded-xl bg-[var(--color-action)] hover:bg-[var(--color-action-hover)] px-3 sm:px-5 text-xs font-bold text-white shadow-md shadow-indigo-500/20 transition-all active:scale-95 cursor-pointer justify-self-end whitespace-nowrap"
                data-testid="submit-score-button"
                disabled={
                  requestPending ||
                  liveState.isSettling ||
                  liveState.matchEnded ||
                  connection !== "connected"
                }
                onClick={() => void submitScore()}
                type="button"
              >
                <CheckCircle2 aria-hidden="true" size={17} />
                <span>{submitting ? "Submitting…" : "Submit score"}</span>
              </button>
            </>
          ) : null}
        </footer>
      ) : null}

      {/* Slide-over Exercise Form Instructions Sheet */}
      {guideOpen && !showSummary ? (
        <InstructionsSheet
          exercise={{
            commonMistakes: [
              "Rushing repetitions without locking out",
              "Cutting range of motion short",
            ],
            durationSeconds: totalCeiling,
            equipment: Equipment.BODY_ONLY,
            exerciseId: match.exerciseId,
            formCues: ["Maintain strict cadence", "Full range of motion on every repetition"],
            hasAiSupported: true,
            instructions: [
              "Stand clearly in frame with your full body visible.",
              `Perform ${match.exerciseName} with proper form and steady cadence.`,
              "The AI referee evaluates joint angles and counts valid repetitions automatically.",
            ],
            images: [],
            isWeighted: false,
            name: match.exerciseName,
            notes:
              "Solo ranked challenge mode. Form score and repetition count are monitored at 20 FPS.",
            phase: "main",
            restExerciseSec: 0,
            restSetSec: 0,
            targetReps: 0,
            targetRpe: 9,
            targetSets: 1,
            targetWeightKg: 0,
          }}
          onClose={() => setGuideOpen(false)}
        />
      ) : null}

      {confirmForfeit && !showSummary ? (
        <div
          aria-labelledby="duel-forfeit-title"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
          role="dialog"
        >
          <div className="w-full max-w-[400px] rounded-2xl border border-neutral-200 bg-white p-6">
            <h2 className="text-lg font-bold text-[var(--color-text)]" id="duel-forfeit-title">
              {t("forfeitTitle")}
            </h2>
            <p className="mt-2 text-sm text-[var(--color-text-muted)]">
              {t("forfeitMessage")}
            </p>
            <div className="mt-6 flex gap-2.5">
              <Button
                className="flex-1"
                onClick={() => setConfirmForfeit(false)}
                size="large"
                type="button"
                variant="secondary"
              >
                {t("keepCompeting")}
              </Button>
              <Button
                className="flex-1"
                data-testid="confirm-modal-action-button"
                onClick={() => {
                  setConfirmForfeit(false);
                  void forfeitMatch();
                }}
                size="large"
                type="button"
                variant="danger"
              >
                {t("confirmForfeit")}
              </Button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
