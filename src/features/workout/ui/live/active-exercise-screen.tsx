"use client";

import { BookOpen, Maximize2, TriangleAlert, Volume2, VolumeX } from "lucide-react";
import { useFormatter } from "next-intl";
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

/** "30 sec" for a hold, "10 reps" (plus load when weighted) for a rep-based set. */
function targetLabel(exercise: LiveExercise, spec?: MotionSpec | null): string {
  const isTimed = isTimedExercise(exercise, spec);

  if (isTimed) {
    const sec = exercise.durationSeconds;
    return sec > 0 ? `${sec} sec` : "";
  }
  if (exercise.targetReps <= 0) return "";
  const reps = `${exercise.targetReps} reps`;
  const weighted = exercise.isWeighted && exercise.targetWeightKg > 0;
  return weighted ? `${reps} · ${exercise.targetWeightKg} kg` : reps;
}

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
    rom: number | null;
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
  const format = useFormatter();
  const actions: HeaderAction[] = [
    {
      icon: <TriangleAlert aria-hidden="true" size={18} />,
      key: "pain",
      label: "Report pain",
      onClick: onReportPain,
      tone: "alert",
    },
    {
      icon: <BookOpen aria-hidden="true" size={18} />,
      key: "guide",
      label: "Exercise guide",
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

  const timed = isTimedExercise(exercise, spec);

  const durationTarget = exercise.durationSeconds;
  const setTotal = setTotalSeconds > 0 ? setTotalSeconds : durationTarget;
  const tracking = repCount !== undefined;
  const target = timed ? setTotal : exercise.targetReps;
  const hasInstrument = tracking || (timed && setTotal > 0);
  const unit = timed ? "s" : "";
  const display = tracking
    ? String(repCount) + unit + (target > 0 ? " / " + target + unit : "")
    : formatCountdown(Math.max(0, secondsLeft));
  const ringLabel = timed
    ? tracking
      ? "Verified hold time in this set"
      : "Time remaining in this set"
    : "Reps completed in this set";
  const progress =
    hasInstrument && target > 0 ? (repCount ?? Math.max(0, secondsLeft)) / target : null;

  const volumeLabel = totalVolumeKg > 0 ? `Volume: ${format.number(totalVolumeKg)} kg` : undefined;

  return (
    <div className="live-screen" data-camera-active={cameraActive}>
      <SessionHeader
        actions={actions}
        onBack={onBack}
        subtitle={volumeLabel}
        title={exercise.name}
      />

      <div className="live-screen__stage">
        <ExerciseMedia
          cameraActive={cameraActive}
          exercise={exercise}
          onOpenCamera={onToggleCamera}
          onWatchVideo={onWatchVideo}
        >
          {cameraSlot}
        </ExerciseMedia>
      </div>

      <ExerciseMetaRow
        currentSet={currentSet}
        name={exercise.name}
        recommendedAngle={recommendedAngle}
        target={targetLabel(exercise, spec)}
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
