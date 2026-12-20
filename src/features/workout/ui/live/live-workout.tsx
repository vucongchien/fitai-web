"use client";

import { useLocale, useTranslations } from "next-intl";
import { useCallback, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { preload } from "react-dom";

import {
  cancelAllSpeech,
  getCountAudioUrl,
  playPrerecordedAudio,
  playSyntheticCueTone,
} from "@/features/workout/domain/audio-cues";
import { totalExerciseCount } from "@/features/workout/domain/session-flow";
import type { AppLocale, LiveSessionPlan } from "@/features/workout/model/live-session.types";
import { useAudioCoach } from "@/features/workout/model/use-audio-coach";
import { useCameraStream } from "@/features/workout/model/use-camera-stream";
import { useLiveSession } from "@/features/workout/model/use-live-session";
import { useLiveWorkoutEffects } from "@/features/workout/model/use-live-workout-effects";
import { useMotionEngine } from "@/features/workout/model/use-motion-engine";
import { ActiveExerciseScreen } from "@/features/workout/ui/live/active-exercise-screen";
import { CameraStage } from "@/features/workout/ui/live/camera-stage";
import { LiveWorkoutModals } from "@/features/workout/ui/live/live-workout-modals";
import { PoseStencilOverlay } from "@/features/workout/ui/live/pose-stencil-overlay";
import { RestScreen } from "@/features/workout/ui/live/rest-screen";
import type { SetConfirmData } from "@/features/workout/ui/live/set-confirm-dialog";
import { WorkoutMascot } from "@/features/workout/ui/live/workout-mascot";
import { DEFAULT_LOCALE, isAppLocale } from "@/shared/i18n/config";
import { hapticFeedback } from "@/shared/lib/haptic-feedback";
import { useFullscreenScope } from "@/shared/lib/use-fullscreen-scope";
import { useWakeLock } from "@/shared/lib/use-wake-lock";
import { workoutSprites } from "@/shared/mascots/sprites";
import { toast } from "@/shared/ui/toast";

const ADD_SECONDS = 10;

export function LiveWorkout({ plan }: { plan: LiveSessionPlan }) {
  const t = useTranslations("live.liveWorkout");
  const rawLocale = useLocale();
  const locale: AppLocale = isAppLocale(rawLocale) ? rawLocale : DEFAULT_LOCALE;
  const { toggleFullscreen } = useFullscreenScope();
  const session = useLiveSession(plan);
  const audio = useAudioCoach(plan.playlists);
  const camera = useCameraStream();

  const isWorkoutActive = session.status !== "complete";
  useWakeLock({ enabled: isWorkoutActive });

  const [listening, setListening] = useState(true);
  const [cameraOn, setCameraOn] = useState(true);
  const [guideOpen, setGuideOpen] = useState(false);
  const [endOpen, setEndOpen] = useState(false);
  const [painOpen, setPainOpen] = useState(false);
  const [videoOpen, setVideoOpen] = useState(false);
  const [confirmSetOpen, setConfirmSetOpen] = useState(false);
  const [ruleModalOpen, setRuleModalOpen] = useState(false);

  const motion = useMotionEngine({
    onFallback: (reason) => {
      if (camera.isCustomVideo) {
        return;
      }
      workoutEffects.preserveCameraSet();
      workoutEffects.setManualForSet(true);
      toast.info(
        reason === "low-light"
          ? "Not enough light to track — switching to manual logging."
          : "Camera tracking stopped — switching to manual logging.",
      );
    },
    onFormError: (error) => {
      workoutEffects.recordFormError(error);
      if (error.severity === 2) {
        hapticFeedback.formDanger();
      } else {
        hapticFeedback.formWarning();
      }
      if (!listening || confirmSetOpen || session.status !== "working") {
        return;
      }
      const cue = workoutEffects.getCueForError(
        error.code,
        error.severity,
        error.message,
        error.metric,
      );
      const gapSec = workoutEffects.getAudioCooldownSec(error.severity);
      if (cue.url) {
        audio.playCue(
          {
            audioUrl: cue.url,
            code: error.code,
            severity: error.severity,
            text: cue.text,
          },
          gapSec,
        );
      } else {
        playSyntheticCueTone(error.severity === 2 ? "warning" : "good");
      }
    },
    onRep: (rep) => {
      if (rep.counted && session.status === "working") {
        hapticFeedback.repSuccess();
        if (listening && !confirmSetOpen) {
          playPrerecordedAudio(getCountAudioUrl(rep.count, locale), {
            priority: "normal",
          });
        }
      }
    },
  });

  const reviewedStep = useRef<typeof session.step>(null);
  const reviewSet = useCallback(() => {
    reviewedStep.current = session.step;
    audio.stopCues();
    session.actions.pauseSet();
    setConfirmSetOpen(true);
  }, [audio, session.actions, session.step]);
  const reviewOnce = useCallback(() => {
    if (reviewedStep.current !== session.step) reviewSet();
  }, [reviewSet, session.step]);
  const workoutEffects = useLiveWorkoutEffects({
    reviewSet: reviewOnce,
    audio,
    camera,
    cameraOn,
    locale,
    motion,
    plan,
    session,
  });
  const { abortSession, cameraBranch, exercise, finishSet, finishSession, online, startSet, step } =
    workoutEffects;

  const onBack = useCallback(() => setEndOpen(true), []);
  const onToggleVoice = useCallback(() => {
    setListening((current) => {
      const nextState = !current;
      if (!nextState) {
        audio.stopCues();
        cancelAllSpeech();
      }
      return nextState;
    });
  }, [audio]);

  const sessionStatus = session.status;
  const cameraActive = Boolean(workoutEffects.spec) && cameraOn;

  const durationWarning =
    session.duration === "long" || session.duration === "very-long"
      ? "This session has run long. Want to wrap it up?"
      : null;
  const { protectionNote } = plan;

  const notifiedRef = useRef<{
    durationWarningShown?: string | null;
    offlineShown?: boolean;
    protectionNoteShown?: boolean;
  }>({});

  const [prepCountdown, setPrepCountdown] = useState<number | null>(null);
  const prepTimerRef = useRef<NodeJS.Timeout | null>(null);
  const startSetRef = useRef(startSet);
  startSetRef.current = startSet;
  const listeningRef = useRef(listening);
  listeningRef.current = listening;
  const audioRef = useRef(audio);
  audioRef.current = audio;

  const triggerStartAfterCountdown = useCallback(() => {
    motion.stopCalibration();
    if (prepTimerRef.current !== null) {
      clearInterval(prepTimerRef.current);
    }
    setPrepCountdown(3);
    playSyntheticCueTone("good");
    let count = 3;
    prepTimerRef.current = setInterval(() => {
      count -= 1;
      if (count > 0) {
        setPrepCountdown(count);
        playSyntheticCueTone("good");
      } else {
        if (prepTimerRef.current !== null) {
          clearInterval(prepTimerRef.current);
          prepTimerRef.current = null;
        }
        setPrepCountdown(null);
        playSyntheticCueTone("start");
        startSetRef.current(listeningRef.current);
      }
    }, 1000);
  }, [motion]);

  const beginSetImmediately = useCallback(() => {
    motion.stopCalibration();
    if (prepTimerRef.current !== null) {
      clearInterval(prepTimerRef.current);
      prepTimerRef.current = null;
    }
    setPrepCountdown(null);
    playSyntheticCueTone("start");
    startSetRef.current(listeningRef.current);
  }, [motion]);

  const cameraRef = useRef(camera);
  cameraRef.current = camera;
  const motionRef = useRef(motion);
  motionRef.current = motion;
  const workoutEffectsRef = useRef(workoutEffects);
  workoutEffectsRef.current = workoutEffects;

  const stageRef = useCallback(
    (node: HTMLElement | null) => {
      if (!node) return;

      if (sessionStatus === "ready") {
        if (cameraBranch) {
          motionRef.current.startCalibration();
        } else {
          startSetRef.current(listeningRef.current);
        }
      } else {
        if (prepTimerRef.current !== null) {
          clearInterval(prepTimerRef.current);
          prepTimerRef.current = null;
        }
        setPrepCountdown((prev) => (prev === null ? prev : null));
      }

      if (sessionStatus === "resting" || sessionStatus === "complete") {
        audioRef.current.stopCues();
      }

      if (!online && !notifiedRef.current.offlineShown) {
        notifiedRef.current.offlineShown = true;
        toast.info(t("offlineBanner"));
      } else if (online) {
        notifiedRef.current.offlineShown = false;
      }

      if (durationWarning && notifiedRef.current.durationWarningShown !== durationWarning) {
        notifiedRef.current.durationWarningShown = durationWarning;
        toast.info(`Session Duration: ${durationWarning}`);
      }

      if (protectionNote && !notifiedRef.current.protectionNoteShown) {
        notifiedRef.current.protectionNoteShown = true;
        toast.info(`${protectionNote.title}: ${protectionNote.description}`);
      }

      const cleanupEffects = workoutEffectsRef.current.syncEffects(node);

      return () => {
        if (prepTimerRef.current !== null) {
          clearInterval(prepTimerRef.current);
          prepTimerRef.current = null;
        }
        cleanupEffects?.();
      };
    },
    [
      cameraActive,
      cameraBranch,
      durationWarning,
      locale,
      online,
      protectionNote,
      sessionStatus,
      workoutEffects.completedValue,
      exercise?.exerciseId,
      camera.customVideoSrc,
    ],
  );

  // Clean up media and engine resources safely on unmount without trigger ref loops
  const subscribeCleanup = useCallback(() => {
    return () => {
      if (prepTimerRef.current !== null) {
        clearInterval(prepTimerRef.current);
        prepTimerRef.current = null;
      }
      audio.stopAll();
      workoutEffectsRef.current.resetCameraSync();
      camera.stop();
      motion.dispose();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useSyncExternalStore(
    subscribeCleanup,
    () => 0,
    () => 0,
  );

  // Every hook runs before the early return below: once the last set is
  // logged there is no step, and a hook after it would crash the screen.
  const totalVolumeKg = useMemo(
    () =>
      Math.round(
        session.loggedSets.reduce(
          (sum, s) => sum + (s.weightKg > 0 && s.actualReps > 0 ? s.weightKg * s.actualReps : 0),
          0,
        ),
      ),
    [session.loggedSets],
  );

  if (!step || !exercise) {
    // stageRef runs the session effects, finishing the session among them, so
    // the wrap-up screen needs it too or the last set never completes.
    return (
      <main className="live-screen live-screen--empty" ref={stageRef}>
        <h1>{t("wrappingUp")}</h1>
      </main>
    );
  }

  if (session.status === "working") {
    if (!session.nextStep) {
      preload(workoutSprites.complete, { as: "image", fetchPriority: "low" });
    } else if (session.loggedSets.length === 0 && session.upcomingRestSeconds > 0) {
      preload(workoutSprites.rest, { as: "image", fetchPriority: "low" });
    }
  }

  const isPreSetReady = sessionStatus === "ready" && cameraBranch;

  const cameraStage = cameraActive ? (
    <CameraStage
      activeErrors={motion.activeErrors}
      alert={Boolean(motion.lastError)}
      customVideoSrc={camera.customVideoSrc}
      isCustomVideo={camera.isCustomVideo}
      onClearCustomVideo={camera.clearCustomVideo}
      onFlip={camera.flip}
      onOpenRuleModal={() => setRuleModalOpen(true)}
      onUploadVideo={camera.loadVideoFile}
      pose={motion.pose}
      state={camera.state}
      videoRef={camera.videoRef}
    >
      {isPreSetReady ? (
        prepCountdown !== null ? (
          <div
            className="absolute inset-0 z-40 flex items-center justify-center bg-black/40 backdrop-blur-xs pointer-events-auto cursor-pointer select-none"
            onClick={beginSetImmediately}
            title={t("tapToStart")}
          >
            <div className="text-8xl md:text-9xl font-black text-[var(--color-recovery)] drop-shadow-md animate-scale-up">
              {prepCountdown}
            </div>
          </div>
        ) : (
          <PoseStencilOverlay
            exerciseId={exercise.exerciseId}
            exerciseName={exercise.name}
            onAlignedLock={triggerStartAfterCountdown}
            onSkip={beginSetImmediately}
            onSwitchManual={() => setCameraOn(false)}
            pose={motion.pose}
            recommendedAngle={plan.motionSpecs?.[exercise.exerciseId]?.recommendedCameraAngle}
            rulesUrl={workoutEffects.spec?.localRulesUrl}
            setNumber={step.setNumber}
          />
        )
      ) : null}
    </CameraStage>
  ) : null;

  const onToggleCamera = workoutEffects.spec
    ? () => {
        if (cameraBranch) workoutEffects.preserveCameraSet();
        workoutEffects.setManualForSet(false);
        setCameraOn(!cameraOn);
      }
    : undefined;

  const cameraCount = cameraBranch ? motion.repCount : workoutEffects.capturedCount;
  const secondsElapsed =
    cameraCount ?? (session.setTotal > 0 ? session.setTotal - session.setLeft : 0);
  const aiCountedReps = cameraCount ?? 0;

  const modalsProps = {
    aiCountedReps,
    confirmSetOpen,
    currentSet: step.setNumber,
    endOpen,
    exercise,
    guideOpen,
    loggedSets: session.loggedSets,
    onAbortSession: (...args: Parameters<typeof abortSession>) => void abortSession(...args),
    onCloseConfirmSet: () => {
      session.actions.resumeSet();
      setConfirmSetOpen(false);
    },
    onCloseEnd: () => setEndOpen(false),
    onCloseGuide: () => setGuideOpen(false),
    onClosePain: () => setPainOpen(false),
    onCloseRuleModal: () => setRuleModalOpen(false),
    onCloseVideo: () => setVideoOpen(false),
    onConfirmSet: (data: SetConfirmData) => {
      audio.stopCues();
      setConfirmSetOpen(false);
      void finishSet(listening, data);
    },
    onFinishSession: (confirmOverload: boolean) => void finishSession(confirmOverload),
    onOpenVideo: () => setVideoOpen(true),
    painOpen,
    plan,
    ruleModalOpen,
    secondsElapsed,
    spec: workoutEffects.spec,
    videoOpen,
  };

  if (session.status === "resting") {
    const next = session.step;
    if (!next) return null;
    return (
      <div className="live-workout-root contents" ref={stageRef}>
        <RestScreen
          coach={session.loggedSets.length === 1 ? <WorkoutMascot moment="rest" /> : undefined}
          exerciseNumber={next.sessionPosition}
          nextExercise={next.exercise}
          onAddTime={() => session.actions.addRest(ADD_SECONDS)}
          onBack={onBack}
          onReportPain={() => setPainOpen(true)}
          onSkipRest={session.actions.endRest}
          onToggleFullscreen={toggleFullscreen}
          onToggleVoice={onToggleVoice}
          secondsLeft={session.restLeft}
          totalExercises={totalExerciseCount(plan)}
          totalSeconds={session.restTotal}
          voiceOn={listening}
          workoutTitle={plan.title}
        />
        <LiveWorkoutModals {...modalsProps} includeActiveModals={false} />
      </div>
    );
  }

  return (
    <div className="live-workout-root contents" ref={stageRef}>
      <ActiveExerciseScreen
        cameraActive={cameraActive}
        cameraSlot={cameraStage}
        currentSet={step.setNumber}
        exercise={exercise}
        metrics={motion.metrics}
        onAddTime={() => session.actions.addSetTime(ADD_SECONDS)}
        onBack={onBack}
        onDone={reviewSet}
        onOpenGuide={() => setGuideOpen(true)}
        onReportPain={() => setPainOpen(true)}
        onToggleCamera={onToggleCamera}
        onToggleFullscreen={toggleFullscreen}
        onToggleVoice={onToggleVoice}
        onWatchVideo={undefined}
        recommendedAngle={plan.motionSpecs?.[exercise.exerciseId]?.recommendedCameraAngle}
        repCount={cameraBranch || cameraCount ? cameraCount : undefined}
        secondsLeft={session.setLeft}
        setTotalSeconds={session.setTotal}
        spec={workoutEffects.spec}
        totalSets={exercise.targetSets}
        totalVolumeKg={totalVolumeKg}
        voiceOn={listening}
      />
      <LiveWorkoutModals {...modalsProps} includeActiveModals />
    </div>
  );
}
