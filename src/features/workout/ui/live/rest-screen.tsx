"use client";

import { Maximize2, Plus, SkipForward, TriangleAlert, Volume2, VolumeX } from "lucide-react";
import { useTranslations } from "next-intl";
import type { ReactNode } from "react";

import type { LiveExercise } from "@/features/workout/model/live-session.types";
import { formatCountdown } from "@/features/workout/model/use-session-timer";
import { CountdownRing } from "@/features/workout/ui/live/countdown-ring";
import { ExerciseMedia } from "@/features/workout/ui/live/exercise-media";
import type { HeaderAction } from "@/features/workout/ui/live/session-header";
import { SessionHeader } from "@/features/workout/ui/live/session-header";

import styles from "./workout-mascot.module.css";

/** "10 Reps" or "30 Seconds" — title-cased, matching the rest-screen copy. */
function prescriptionLabel(exercise: LiveExercise): string {
  if (exercise.durationSeconds > 0) {
    return `${exercise.durationSeconds} Seconds`;
  }
  return `${exercise.targetReps} Reps`;
}

export function RestScreen({
  coach,
  exerciseNumber,
  nextExercise,
  onAddTime,
  onBack,
  onReportPain,
  onSkipRest,
  onToggleFullscreen,
  onToggleVoice,
  secondsLeft,
  totalExercises,
  totalSeconds,
  voiceOn,
  workoutTitle,
}: {
  coach?: ReactNode;
  workoutTitle: string;
  nextExercise: LiveExercise;
  exerciseNumber: number;
  totalExercises: number;
  secondsLeft: number;
  /** Full length of this rest, so the ring has a denominator. 0 hides the arc. */
  totalSeconds: number;
  onBack: () => void;
  /** "Something hurts" — reachable during rest as well as mid-set. */
  onReportPain: () => void;
  onToggleVoice: () => void;
  voiceOn: boolean;
  onToggleFullscreen: () => void;
  onAddTime: () => void;
  onSkipRest: () => void;
}) {
  const t = useTranslations("live.restScreen");
  const actions: HeaderAction[] = [
    {
      icon: <TriangleAlert aria-hidden="true" size={18} />,
      key: "pain",
      label: "Report pain",
      onClick: onReportPain,
      tone: "alert",
    },
    {
      active: voiceOn,
      icon: voiceOn ? (
        <Volume2 aria-hidden="true" size={18} />
      ) : (
        <VolumeX aria-hidden="true" size={18} />
      ),
      key: "voice",
      label: "Voice guide",
      onClick: onToggleVoice,
    },
    {
      icon: <Maximize2 aria-hidden="true" size={18} />,
      key: "fullscreen",
      label: "Fullscreen",
      onClick: onToggleFullscreen,
    },
  ];

  return (
    <div className="live-screen live-screen--rest">
      <SessionHeader actions={actions} onBack={onBack} title={workoutTitle} />

      <ExerciseMedia exercise={nextExercise} />

      <div className={coach ? styles.restNext : "contents"}>
        <div className={coach ? `live-next ${styles.restCopy}` : "live-next"}>
          <p className="live-next__badge">
            {t("next")}{" "}
            <span className="live-next__count">
              {exerciseNumber}/{totalExercises}
            </span>
          </p>
          <p className="live-next__name">{nextExercise.name}</p>
          <p className="live-next__prescription">{prescriptionLabel(nextExercise)}</p>
        </div>
        {coach}
      </div>

      <div className="live-rest">
        <button
          aria-label={t("addTenSeconds")}
          className="live-timerbar__side"
          onClick={onAddTime}
          type="button"
        >
          <Plus aria-hidden="true" size={20} />
          <span>10s</span>
        </button>

        <CountdownRing
          display={formatCountdown(Math.max(0, secondsLeft))}
          label={t("restTimeRemaining")}
          progress={totalSeconds > 0 ? Math.max(0, secondsLeft) / totalSeconds : null}
          tone="recovery"
        />

        <button
          aria-label={t("skipRest")}
          className="live-timerbar__side"
          onClick={onSkipRest}
          type="button"
        >
          <SkipForward aria-hidden="true" size={20} />
          <span>{t("skip")}</span>
        </button>
      </div>

      <p className="live-rest__note">{t("autoStartHint")}</p>
    </div>
  );
}
