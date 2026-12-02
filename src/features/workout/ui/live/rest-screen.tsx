"use client";

import { Maximize2, Plus, SkipForward, TriangleAlert, Volume2, VolumeX } from "lucide-react";
import { useTranslations } from "next-intl";

import type { LiveExercise } from "@/features/workout/model/live-session.types";
import { formatCountdown } from "@/features/workout/model/use-session-timer";
import { CountdownRing } from "@/features/workout/ui/live/countdown-ring";
import { ExerciseMedia } from "@/features/workout/ui/live/exercise-media";
import type { HeaderAction } from "@/features/workout/ui/live/session-header";
import { SessionHeader } from "@/features/workout/ui/live/session-header";

export function RestScreen({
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
  const t = useTranslations("live");

  const prescriptionText =
    nextExercise.durationSeconds > 0
      ? t("live.rest.prescriptionSeconds", { seconds: nextExercise.durationSeconds })
      : t("live.rest.prescriptionReps", { reps: nextExercise.targetReps });

  const actions: HeaderAction[] = [
    {
      icon: <TriangleAlert aria-hidden="true" size={18} />,
      key: "pain",
      label: t("live.header.reportPain"),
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
      label: t("live.header.voiceGuide"),
      onClick: onToggleVoice,
    },
    {
      icon: <Maximize2 aria-hidden="true" size={18} />,
      key: "fullscreen",
      label: t("live.header.fullscreen"),
      onClick: onToggleFullscreen,
    },
  ];

  return (
    <div className="live-screen live-screen--rest">
      <SessionHeader actions={actions} onBack={onBack} title={workoutTitle} />

      <ExerciseMedia exercise={nextExercise} />

      <div className="live-next">
        <p className="live-next__badge">
          {t("live.rest.next")}{" "}
          <span className="live-next__count">
            {exerciseNumber}/{totalExercises}
          </span>
        </p>
        <p className="live-next__name">{nextExercise.name}</p>
        <p className="live-next__prescription">{prescriptionText}</p>
      </div>

      <div className="live-rest">
        <button
          aria-label={t("live.rest.addTenSecondsAria")}
          className="live-timerbar__side"
          onClick={onAddTime}
          type="button"
        >
          <Plus aria-hidden="true" size={20} />
          <span>10s</span>
        </button>

        <CountdownRing
          display={formatCountdown(Math.max(0, secondsLeft))}
          label={t("live.rest.timeRemainingAria")}
          progress={totalSeconds > 0 ? Math.max(0, secondsLeft) / totalSeconds : null}
          tone="recovery"
        />

        <button
          aria-label={t("live.rest.skipRestAria")}
          className="live-timerbar__side"
          onClick={onSkipRest}
          type="button"
        >
          <SkipForward aria-hidden="true" size={20} />
          <span>{t("live.rest.skip")}</span>
        </button>
      </div>

      <p className="live-rest__note">{t("live.rest.autoStartNote")}</p>
    </div>
  );
}
