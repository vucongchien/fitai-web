"use client";

import { AlertCircle, CheckCircle2, Flag, HelpCircle, ShieldAlert, Swords } from "lucide-react";
import { useLocale } from "next-intl";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useMemo, useState } from "react";

import {
  formatChallengeScore,
  formatSecondsClock,
  resolveParticipants,
} from "@/features/solo-match/domain/match-state";
import type { SoloMatchSummary } from "@/features/solo-match/model/solo-match.types";
import { useSoloDuel } from "@/features/solo-match/model/use-solo-duel";
import { DuelGameplay } from "@/features/solo-match/ui/duel-gameplay";
import { DuelSettlementSplash } from "@/features/solo-match/ui/duel-settlement-splash";
import { DuelVersusHud } from "@/features/solo-match/ui/duel-versus-hud";
import { DuelWaitingNotice } from "@/features/solo-match/ui/duel-waiting-notice";
import type { CoachingStyle } from "@/features/workout/model/live-session.types";
import { CountdownRing } from "@/features/workout/ui/live/countdown-ring";
import { InstructionsSheet } from "@/features/workout/ui/live/instructions-sheet";
import { SessionHeader } from "@/features/workout/ui/live/session-header";
import type { HeaderAction } from "@/features/workout/ui/live/session-header";
import { Equipment } from "@/shared/api/gen/contracts/supporting/exercise/v1/message/taxonomy_pb";
import { DEFAULT_LOCALE, isAppLocale } from "@/shared/i18n/config";
import { NAV_BACK, NAV_FORWARD } from "@/shared/ui/transition-types";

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
  const router = useRouter();
  const rawLocale = useLocale();
  const activeLocale = isAppLocale(rawLocale) ? rawLocale : DEFAULT_LOCALE;
  const [confirmAction, setConfirmAction] = useState<"submit" | "forfeit" | null>(null);
  const [isAligned, setIsAligned] = useState(false);
  const [guideOpen, setGuideOpen] = useState(false);

  const handleMatchEnded = useCallback(
    (endedMatchId: string) => {
      router.push(`/challenge/${endedMatchId}/result`);
    },
    [router],
  );

  const {
    camera,
    checkInExpired,
    checkInSeconds,
    forfeitMatch,
    leaveMatch,
    liveState,
    opponentLeft,
    pose,
    retryCamera,
    submitScore,
  } = useSoloDuel({
    coachingStyle,
    dialogueEngineUrl,
    locale: activeLocale,
    // A blocked duel never starts the camera or the referee.
    match: blockedReason ? null : match,
    onMatchEnded: handleMatchEnded,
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
            Cannot Start This Challenge
          </h1>
          <p className="mt-2 text-sm text-[var(--color-text-muted)]">{blockedReason}</p>
          <div className="mt-6 flex justify-center">
            <Link
              className="inline-flex h-12 items-center justify-center gap-2 rounded-[12px] bg-[var(--color-action)] px-6 text-sm font-bold text-white transition-colors hover:opacity-90"
              href="/challenge"
              transitionTypes={NAV_BACK}
            >
              <Swords aria-hidden="true" size={17} />
              Return to Solo Lobby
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
            Arena Session Not Found
          </h1>
          <p className="mt-2 text-sm text-[var(--color-text-muted)]">
            This solo challenge could not be loaded or is no longer active.
          </p>
          <div className="mt-6 flex justify-center">
            <Link
              className="inline-flex h-12 items-center justify-center gap-2 rounded-[12px] bg-[var(--color-action)] px-6 text-sm font-bold text-white transition-colors hover:opacity-90"
              href="/challenge"
              transitionTypes={NAV_BACK}
            >
              <Swords aria-hidden="true" size={17} />
              Return to Solo Lobby
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const { me, opponent } = resolveParticipants(match, currentUserId);
  const myDisplayName = me?.displayName || "You";
  const opponentDisplayName = opponent?.displayName || "Challenger";
  const isSpectating = liveState.myStatus === "SPECTATING" || liveState.myStatus === "COMPLETED";

  const totalCeiling =
    match.ceilingSeconds && match.ceilingSeconds > 0 ? match.ceilingSeconds : 300;
  const ceilingProgress = Math.max(
    0,
    Math.min(1, liveState.remainingCeilingSeconds / totalCeiling),
  );

  return (
    <div
      className="live-screen live-screen--duel"
      data-camera-active={!isSpectating && !waiting}
      data-spectating={isSpectating}
      data-waiting={waiting}
    >
      {/* Universal Session Header with Form Guide action button */}
      <SessionHeader
        actions={waiting ? [] : headerActions}
        onBack={() => (leaveFreely ? router.push("/challenge") : setConfirmAction("forfeit"))}
        title={match.exerciseName}
      />

      {/* Row 2: Top Arena Scoreboard Strip (OUTSIDE and ABOVE Camera Stage) */}
      {!isSpectating && !waiting ? (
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

      {waitingNoticeState && !isSpectating ? (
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

      {/* Row 3: Central Media Stage (Spectating Mode OR Clean Camera Feed with Stencil) */}
      {isSpectating ? (
        <section
          aria-live="polite"
          className="live-screen__media relative flex flex-col items-center justify-center rounded-[var(--radius-hero)] border border-neutral-200/90 bg-white p-6 sm:p-8 text-center shadow-xs"
          data-testid="spectating-stage"
        >
          {/* Subtle Live Radar Indicator */}
          <div className="inline-flex items-center gap-2 rounded-full bg-[var(--color-action-soft)] px-3.5 py-1 text-xs font-bold text-[var(--color-action)]">
            <span className="h-2 w-2 rounded-full bg-[var(--color-action)] animate-pulse" />
            <span>Live Duel In Progress</span>
          </div>

          <h2 className="mt-3.5 text-xl sm:text-2xl font-extrabold tracking-tight text-[var(--color-text)]">
            Your Score Is Locked In ({formatChallengeScore(liveState.myValue, match.challengeType)})
          </h2>
          <p className="mt-1 text-xs sm:text-sm text-[var(--color-text-muted)] max-w-sm leading-relaxed">
            Camera paused. Spectating{" "}
            <strong className="text-[var(--color-text)] font-semibold">
              {opponentDisplayName}
            </strong>{" "}
            until their set concludes.
          </p>

          {/* Symmetrical Two-Player Duel Tracker (Single-line names, NO '(YOU)' tag) */}
          <div className="mt-6 w-full max-w-md rounded-2xl border border-neutral-200/90 bg-neutral-50/70 p-5">
            <div className="grid grid-cols-[1fr_auto_1fr] gap-3 sm:gap-4 items-center">
              {/* You */}
              <div className="flex flex-col items-start pr-1 min-w-0">
                <span className="text-[11px] font-extrabold tracking-wider text-[var(--color-action)] uppercase truncate max-w-[130px] sm:max-w-[180px]">
                  {myDisplayName}
                </span>
                <div className="mt-1.5 text-3xl sm:text-4xl font-extrabold tracking-tight text-[var(--color-text)] tabular-nums [font-family:var(--font-display)]">
                  {formatChallengeScore(liveState.myValue, match.challengeType)}
                </div>
                <span className="mt-2 inline-flex items-center gap-1 rounded-full bg-white border border-neutral-200 px-2 py-0.5 text-[10px] font-bold text-neutral-600">
                  <CheckCircle2 size={11} className="text-emerald-500" />
                  Locked
                </span>
              </div>

              {/* Center: Subtle VS Pill */}
              <div className="flex items-center justify-center">
                <span className="flex h-7 w-7 items-center justify-center rounded-full bg-white border border-neutral-200 text-[10px] font-extrabold text-neutral-400">
                  VS
                </span>
              </div>

              {/* Rival */}
              <div className="flex flex-col items-end pl-1 min-w-0">
                <span className="text-[11px] font-extrabold tracking-wider text-neutral-500 uppercase truncate max-w-[130px] sm:max-w-[180px]">
                  {opponentDisplayName}
                </span>
                <div className="mt-1.5 text-3xl sm:text-4xl font-extrabold tracking-tight text-[var(--color-text)] tabular-nums [font-family:var(--font-display)]">
                  {formatChallengeScore(liveState.opponentValue, match.challengeType)}
                </div>
                <span className="mt-2 inline-flex items-center gap-1 rounded-full bg-white border border-neutral-200 px-2 py-0.5 text-[10px] font-bold text-[var(--color-action)]">
                  <span className="h-1.5 w-1.5 rounded-full bg-[var(--color-action)] animate-pulse" />
                  {liveState.opponentStatus === "COMPLETED" ? "Submitted" : "Active"}
                </span>
              </div>
            </div>
          </div>
        </section>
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

      {/* Row 4: Universal Footer (Forfeit / Ticking Countdown Ring / Submit Button) */}
      <footer className="live-screen__footer">
        {isSpectating ? (
          <div className="col-span-3 flex justify-center py-2">
            <Link
              className="inline-flex h-12 items-center justify-center gap-2 rounded-xl bg-[var(--color-action)] px-8 text-sm font-bold text-white shadow-xs transition-transform hover:opacity-95 active:scale-[0.99]"
              href={`/challenge/${match.matchId}/result`}
              transitionTypes={NAV_FORWARD}
            >
              View Match Report
            </Link>
          </div>
        ) : waiting && !checkInExpired ? (
          <Link
            href="/challenge"
            className="col-span-3 mx-auto inline-flex min-h-12 items-center px-4 text-sm font-semibold"
          >
            Back to Solo Challenge
          </Link>
        ) : !waiting ? (
          <>
            {/* Left: Forfeit secondary action with pepper-grey border */}
            <button
              aria-label="Forfeit match"
              className="flex h-12 min-w-0 sm:min-w-[4.5rem] items-center justify-center gap-1 sm:gap-1.5 rounded-xl border border-neutral-300 bg-white/95 px-3 sm:px-4 text-xs font-bold text-neutral-600 shadow-xs transition-all hover:bg-neutral-50 hover:text-neutral-900 active:scale-95 cursor-pointer justify-self-start whitespace-nowrap"
              data-testid="open-forfeit-modal-button"
              onClick={() => setConfirmAction("forfeit")}
              type="button"
            >
              <Flag aria-hidden="true" size={15} />
              <span>Forfeit</span>
            </button>

            {/* Center: CountdownRing for Ceiling Timer (Ticking second-by-second) */}
            <div data-testid="duel-ceiling-timer">
              <CountdownRing
                display={formatSecondsClock(liveState.remainingCeilingSeconds)}
                label="Match ceiling countdown"
                progress={ceilingProgress}
                tone="action"
              />
            </div>

            {/* Right: Submit Score primary action (Vibrant Relay Blue) */}
            <button
              aria-label="Submit Score"
              className="flex h-12 min-w-0 sm:min-w-[5rem] items-center justify-center gap-1 sm:gap-1.5 rounded-xl bg-[var(--color-action)] hover:bg-[var(--color-action-hover)] px-3 sm:px-5 text-xs font-bold text-white shadow-md shadow-indigo-500/20 transition-all active:scale-95 cursor-pointer justify-self-end whitespace-nowrap"
              data-testid="open-submit-modal-button"
              onClick={() => setConfirmAction("submit")}
              type="button"
            >
              <CheckCircle2 aria-hidden="true" size={17} />
              <span>Submit</span>
            </button>
          </>
        ) : null}
      </footer>

      {/* Slide-over Exercise Form Instructions Sheet */}
      {guideOpen ? (
        <InstructionsSheet
          exercise={{
            commonMistakes: [
              "Rushing repetitions without locking out",
              "Cutting range of motion short",
            ],
            durationSeconds: match.ceilingSeconds || 300,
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

      {/* Confirmation Modal for Submit Score or Forfeit */}
      {confirmAction ? (
        <div
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-[2px]"
          role="dialog"
        >
          <div className="w-full max-w-[400px] rounded-2xl border border-neutral-200 bg-white p-6 shadow-2xl">
            <div className="flex items-center gap-3">
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[var(--color-action-soft)] text-[var(--color-action)]">
                {confirmAction === "submit" ? (
                  <CheckCircle2 aria-hidden="true" size={22} />
                ) : (
                  <ShieldAlert aria-hidden="true" size={22} />
                )}
              </div>
              <div>
                <h2 className="text-lg font-bold text-[var(--color-text)]">
                  {confirmAction === "submit" ? "Lock In Your Score?" : "Forfeit This Duel?"}
                </h2>
                <p className="text-xs font-medium text-[var(--color-text-muted)]">
                  {confirmAction === "submit"
                    ? `Current Verified Score: ${formatChallengeScore(liveState.myValue, match.challengeType)}`
                    : "This action ends your run immediately."}
                </p>
              </div>
            </div>

            <p className="mt-4 text-xs leading-relaxed text-[var(--color-text-muted)]">
              {confirmAction === "submit"
                ? "Once submitted, your score is locked in. You will switch to Spectating Mode to watch your opponent finish."
                : "Forfeiting records an immediate loss for this duel and awards Victory to your rival."}
            </p>

            <div className="mt-6 flex gap-2.5">
              <button
                className="flex h-11 flex-1 items-center justify-center rounded-xl border border-neutral-200 bg-white px-4 text-xs font-bold text-[var(--color-text)] transition-colors hover:bg-neutral-50 active:scale-[0.99]"
                onClick={() => setConfirmAction(null)}
                type="button"
              >
                Keep Competing
              </button>

              <button
                className={`flex h-11 flex-1 items-center justify-center rounded-xl px-4 text-xs font-bold text-white transition-colors active:scale-[0.99] ${
                  confirmAction === "submit"
                    ? "bg-[var(--color-action)] hover:bg-[var(--color-action-hover)]"
                    : "bg-red-600 hover:bg-red-700"
                }`}
                data-testid="confirm-modal-action-button"
                onClick={async () => {
                  const action = confirmAction;
                  setConfirmAction(null);
                  if (action === "submit") {
                    await submitScore();
                  } else {
                    await forfeitMatch();
                  }
                }}
                type="button"
              >
                {confirmAction === "submit" ? "Confirm & Spectate" : "Confirm Forfeit"}
              </button>
            </div>
          </div>
        </div>
      ) : null}

      {liveState.isSettling ? (
        <DuelSettlementSplash
          myName={myDisplayName}
          myScore={formatChallengeScore(liveState.myValue, match.challengeType)}
          opponentName={opponentDisplayName}
          opponentScore={formatChallengeScore(liveState.opponentValue, match.challengeType)}
        />
      ) : null}
    </div>
  );
}
