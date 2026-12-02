"use client";

import { BookOpen, Maximize2, TriangleAlert, Volume2, VolumeX } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import type { ReactNode } from "react";

import { isTimedExercise } from "@/features/workout/domain/session-guards";
import type { LiveExercise, MotionSpec } from "@/features/workout/model/live-session.types";
import { formatCountdown } from "@/features/workout/model/use-session-timer";
import { ActiveTimerBar } from "@/features/workout/ui/live/active-timer-bar";
import { CoachingPanel } from "@/features/workout/ui/live/coaching-panel";
import { ExerciseMedia } from "@/features/workout/ui/live/exercise-media";
import { ExerciseMetaRow } from "@/features/workout/ui/live/exercise-meta-row";
import type { HeaderAction } from "@/features/workout/ui/live/session-header";
import { SessionHeader } from "@/features/workout/ui/live/session-header";

import { LOCALE_METADATA, type AppLocale } from "@/shared/i18n/config";

export function ActiveExerciseScreen({
  cameraActive,
  cameraSlot,
  currentSet,
  exercise,
  spec,
  onAddTime,
  onBack,
  onDone,
  onOpenGuide,
  onReportPain,
  onToggleCamera,
  onToggleFullscreen,
  onToggleVoice,
  onWatchVideo,
  recommendedAngle,
  repCount,
  secondsLeft,
  setTotalSeconds = 0,
  totalSets,
  totalVolumeKg = 0,
  voiceOn,
}: {
  exercise: LiveExercise;
  spec?: MotionSpec | null;
  currentSet: number;
  totalSets: number;
  totalVolumeKg?: number;
  recommendedAngle?: string;
  secondsLeft: number;
  setTotalSeconds?: number;
  repCount?: number;
  metrics?: {
    angle: number;
    rom: number;
    phase: string;
    startDeg: number;
    endDeg: number;
  } | null;
  cameraActive: boolean;
  onToggleCamera?: () => void;
  onBack: () => void;
  onOpenGuide: () => void;
  onReportPain: () => void;
  onToggleVoice: () => void;
  onWatchVideo?: () => void;
  voiceOn: boolean;
  onToggleFullscreen: () => void;
  onDone: () => void;
  onAddTime: () => void;
  cameraSlot?: ReactNode;
}) {
  const t = useTranslations("live");
  const locale = useLocale() as AppLocale;
  const bcp47 = LOCALE_METADATA[locale]?.bcp47 ?? "en-US";

  const actions: HeaderAction[] = [
    {
      icon: <TriangleAlert aria-hidden="true" size={18} />,
      key: "pain",
      label: t("live.header.reportPain"),
      onClick: onReportPain,
      tone: "alert",
    },
    {
      icon: <BookOpen aria-hidden="true" size={18} />,
      key: "guide",
      label: t("live.header.exerciseGuide"),
      onClick: onOpenGuide,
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

  const timed = isTimedExercise(exercise, spec);

  const durationTarget = exercise.durationSeconds > 0 ? exercise.durationSeconds : 30;
  const setTotal = setTotalSeconds > 0 ? setTotalSeconds : durationTarget;
  const tracking = !timed && repCount !== undefined && exercise.targetReps > 0;
  const hasInstrument = timed || tracking;

  const display = timed
    ? repCount && repCount > 0
      ? `${repCount}s / ${setTotal}s`
      : formatCountdown(Math.max(0, secondsLeft))
    : `${repCount ?? 0} / ${exercise.targetReps}`;

  const ringLabel = timed
    ? t("live.active.ringTimeRemaining")
    : t("live.active.ringRepsCompleted");
  const progress = timed
    ? repCount && repCount > 0
      ? Math.min(1, repCount / setTotal)
      : setTotal > 0
        ? Math.max(0, secondsLeft) / setTotal
        : null
    : tracking
      ? repCount! / exercise.targetReps
      : null;

  const volumeLabel =
    totalVolumeKg > 0
      ? t("live.header.volume", { volume: new Intl.NumberFormat(bcp47).format(totalVolumeKg) })
      : undefined;

  const targetText = timed
    ? t("live.active.targetSeconds", { seconds: durationTarget })
    : exercise.isWeighted && exercise.targetWeightKg > 0
      ? t("live.active.targetRepsWeighted", {
          reps: exercise.targetReps,
          weight: exercise.targetWeightKg,
        })
      : t("live.active.targetReps", { reps: exercise.targetReps });

  return (
    <div className="live-screen" data-camera-active={cameraActive}>
      <SessionHeader
        actions={actions}
        onBack={onBack}
        subtitle={volumeLabel}
        title={exercise.name}
      />

      <ExerciseMedia
        cameraActive={cameraActive}
        exercise={exercise}
        onOpenCamera={onToggleCamera}
        onWatchVideo={onWatchVideo}
      >
        {cameraSlot}
      </ExerciseMedia>

      <ExerciseMetaRow
        currentSet={currentSet}
        name={exercise.name}
        recommendedAngle={recommendedAngle}
        target={targetText}
        totalSets={totalSets}
      />

      <CoachingPanel exercise={exercise} />

      <ActiveTimerBar
        addSeconds={10}
        display={display}
        hasInstrument={hasInstrument}
        label={ringLabel}
        onAddTime={onAddTime}
        onDone={onDone}
        progress={progress}
        timed={timed}
      />
    </div>
  );
}
