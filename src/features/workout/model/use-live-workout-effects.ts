"use client";

import { useQuery } from "@tanstack/react-query";
import { useCallback, useMemo, useRef, useState, useSyncExternalStore } from "react";

import {
  preloadExerciseDialogueAudio,
  scheduleBackgroundWorkoutAudioPreload,
} from "@/features/workout/domain/audio-cache";
import {
  getLifecycleAudioUrl,
  getSystemCueAudioUrl,
  mapCueToSpokenText,
  playPrerecordedAudio,
} from "@/features/workout/domain/audio-cues";
import {
  ensureDialogueLoaded,
  preloadMotionAssets,
} from "@/features/workout/domain/motion-asset-loader";
import { isTimedExercise } from "@/features/workout/domain/session-guards";
import type {
  AppLocale,
  CoachingStyle,
  CueSeverity,
  LiveSessionPlan,
  MotionSpec,
  VoiceFeedbackMetric,
} from "@/features/workout/model/live-session.types";
import type { AudioCoach } from "@/features/workout/model/use-audio-coach";
import type { useCameraStream } from "@/features/workout/model/use-camera-stream";
import type { LiveSessionController } from "@/features/workout/model/use-live-session";
import type { useMotionEngine } from "@/features/workout/model/use-motion-engine";
import { useWorkoutSessionSync } from "@/features/workout/model/use-workout-session-sync";
import { resolveDialogueAssetUrl } from "@/shared/motion/asset-url";
import {
  DEFAULT_AUDIO_COOLDOWN_SECONDS,
  extractLocalizedStyleEntry,
  getCooldownForSeverity,
  resolveAudioCooldownSeconds,
} from "@/shared/motion/rule-parser";
import { toast } from "@/shared/ui/toast";

const subscribeOnline = (callback: () => void) => {
  if (typeof window === "undefined") return () => {};
  window.addEventListener("online", callback);
  window.addEventListener("offline", callback);
  return () => {
    window.removeEventListener("online", callback);
    window.removeEventListener("offline", callback);
  };
};
const getOnlineSnapshot = () => (typeof navigator === "undefined" ? true : navigator.onLine);
const getOnlineServerSnapshot = () => true;

export function resolveCoachingStyle(preferredStyle?: CoachingStyle): CoachingStyle {
  if (preferredStyle) {
    return preferredStyle;
  }
  if (typeof window === "undefined") {
    return "normal";
  }
  const directStyle =
    localStorage.getItem("fitai-coaching-style") || localStorage.getItem("fitai-coach-style");

  if (directStyle) {
    const s = directStyle.toLowerCase();
    if (s === "strict" || s === "direct") return "strict";
    if (s === "gentle" || s === "motivational" || s === "calm") return "gentle";
    if (s === "normal" || s === "scientific" || s === "balanced") return "normal";
  }

  try {
    const onboarding = localStorage.getItem("fitai-onboarding");
    if (onboarding) {
      const parsed = JSON.parse(onboarding);
      const coachStyle = (parsed?.coachStyle || "").toString().toLowerCase();
      if (coachStyle === "strict" || coachStyle === "direct") return "strict";
      if (coachStyle === "motivational" || coachStyle === "calm" || coachStyle === "gentle")
        return "gentle";
      if (coachStyle === "scientific" || coachStyle === "balanced" || coachStyle === "normal")
        return "normal";
    }
  } catch {
    // Ignore parse error
  }

  return "normal";
}

export function normalizeErrorCodeToMetricKey(code: string, metric?: string): string {
  if (metric && metric.trim().length > 0) {
    return metric.trim().toLowerCase();
  }
  return code
    .trim()
    .toLowerCase()
    .replace(/^err_/, "")
    .replace(/_(too_low|too_high|too_acute|too_obtuse)$/, "");
}

export interface ResolvedVoiceCue {
  text: string;
  url: string;
}

export function resolveVoiceFeedbackCue(
  feedbacks: Record<string, VoiceFeedbackMetric> | null | undefined,
  code: string,
  severity: CueSeverity,
  style: CoachingStyle,
  fallbackMessage: string,
  metric?: string,
  locale: AppLocale = "vi",
): ResolvedVoiceCue {
  const normalizedMetric = normalizeErrorCodeToMetricKey(code, metric);
  const candidates = Array.from(
    new Set(
      [code, code.toUpperCase(), metric, normalizedMetric, code.toLowerCase()].filter(
        Boolean,
      ) as string[],
    ),
  );
  const severityKey = severity === 2 ? "danger" : "warning";
  const fallbackSeverityKey = severity === 2 ? "warning" : "danger";

  if (feedbacks) {
    for (const key of candidates) {
      const fb = feedbacks[key];
      const block = fb?.severities?.[severityKey];
      if (block?.styles) {
        const entry = extractLocalizedStyleEntry(
          block.styles[style] ?? block.styles.normal,
          locale,
        );
        if (entry.text || entry.url) {
          return {
            text: entry.text || mapCueToSpokenText(fallbackMessage || code, locale),
            url: entry.url,
          };
        }
      }
    }

    for (const key of candidates) {
      const fb = feedbacks[key];
      const altBlock = fb?.severities?.[fallbackSeverityKey];
      if (altBlock?.styles) {
        const entry = extractLocalizedStyleEntry(
          altBlock.styles[style] ?? altBlock.styles.normal,
          locale,
        );
        if (entry.text || entry.url) {
          return {
            text: entry.text || mapCueToSpokenText(fallbackMessage || code, locale),
            url: entry.url,
          };
        }
      }
    }
  }

  return {
    text: mapCueToSpokenText(fallbackMessage || code, locale),
    url: getSystemCueAudioUrl(code, locale) ?? getSystemCueAudioUrl(metric, locale) ?? "",
  };
}

export function resolveVoiceFeedbackCueText(
  feedbacks: Record<string, VoiceFeedbackMetric> | null | undefined,
  code: string,
  severity: CueSeverity,
  style: CoachingStyle,
  fallbackMessage: string,
  metric?: string,
  locale: AppLocale = "vi",
): string {
  return resolveVoiceFeedbackCue(feedbacks, code, severity, style, fallbackMessage, metric, locale)
    .text;
}

export function useLiveWorkoutEffects({
  reviewSet,
  audio,
  camera,
  cameraOn = true,
  locale = "vi",
  motion,
  plan,
  session,
}: {
  reviewSet: () => void;
  plan: LiveSessionPlan;
  session: LiveSessionController;
  audio: AudioCoach;
  camera: ReturnType<typeof useCameraStream>;
  motion: ReturnType<typeof useMotionEngine>;
  cameraOn?: boolean;
  locale?: AppLocale;
}) {
  const online = useSyncExternalStore(subscribeOnline, getOnlineSnapshot, getOnlineServerSnapshot);

  const elapsedSecRef = useRef(session.elapsedSec);
  elapsedSecRef.current = session.elapsedSec;

  const { step } = session;
  const exercise = step?.exercise ?? null;
  const spec: MotionSpec | null = useMemo(
    () => (exercise?.hasAiSupported ? (plan.motionSpecs[exercise.exerciseId] ?? null) : null),
    [exercise, plan.motionSpecs],
  );

  const normalizedDialogueUrl = useMemo(
    () =>
      spec?.dialogueEngineUrl
        ? resolveDialogueAssetUrl(spec.dialogueEngineUrl, spec.exerciseId, exercise?.name)
        : "",
    [exercise?.name, spec],
  );

  const { data: fetchedDialogue } = useQuery({
    enabled: Boolean(normalizedDialogueUrl),
    queryFn: async () => {
      if (!normalizedDialogueUrl) return null;
      const dialogue = await ensureDialogueLoaded(
        spec?.dialogueEngineUrl,
        spec?.exerciseId,
        exercise?.name,
      );
      const feedbacks = dialogue?.voice_feedbacks ?? null;
      const audioCooldownSeconds = resolveAudioCooldownSeconds(dialogue);
      const activeStyle = resolveCoachingStyle(plan.coachingStyle);
      if (feedbacks) {
        // Tier 1: preload only this exercise's MP3s immediately
        void preloadExerciseDialogueAudio(feedbacks, locale, activeStyle);
      }
      // Tier 2: schedule idle background cache for counts, system cues, and other exercises
      scheduleBackgroundWorkoutAudioPreload(locale, activeStyle);
      return { audioCooldownSeconds, feedbacks };
    },
    queryKey: ["dialogue-engine", normalizedDialogueUrl, locale, plan.coachingStyle ?? "auto"],
    staleTime: 5 * 60_000,
  });
  const voiceFeedbacks = fetchedDialogue?.feedbacks ?? null;
  const audioCooldownSeconds =
    fetchedDialogue?.audioCooldownSeconds ?? DEFAULT_AUDIO_COOLDOWN_SECONDS;

  const cameraRef = useRef(camera);
  const motionRef = useRef(motion);
  cameraRef.current = camera;
  motionRef.current = motion;

  const exerciseId = exercise?.exerciseId ?? null;
  const [prevExerciseId, setPrevExerciseId] = useState(exerciseId);
  const [manualForSet, setManualForSet] = useState(false);

  if (exerciseId !== prevExerciseId) {
    setPrevExerciseId(exerciseId);
    setManualForSet(false);
  }

  const cameraBranch = cameraOn && Boolean(spec) && !manualForSet;
  const sessionStatus = session.status;
  const statusRef = useRef(sessionStatus);
  statusRef.current = sessionStatus;
  const wantCameraStream = Boolean(spec) && cameraOn && sessionStatus !== "complete";

  const lastCueTimesRef = useRef<Record<string, number>>({});
  const autoFinishTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const targetCompletedAnnouncedRef = useRef(false);
  const lastTargetRepsRef = useRef<number>(0);

  const playCueByCode = useCallback(
    (code: string, listening: boolean) => {
      if (!listening) {
        return;
      }
      if (session.status !== "working" && !code.startsWith("set-")) {
        return;
      }

      const nowSec = Date.now() / 1000;
      const cooldownSec = spec?.cueCooldownSec?.[code] ?? (code.startsWith("set-") ? 0 : 180.0);
      const lastTime = lastCueTimesRef.current[code] ?? 0;

      if (nowSec - lastTime < cooldownSec) {
        return;
      }
      lastCueTimesRef.current[code] = nowSec;

      if (spec) {
        const cue = spec.cues.find((entry) => entry.code === code);
        if (cue) {
          if (cue.audioUrl) {
            audio.playCue(cue, cooldownSec);
          }
          return;
        }
      }
      if (code === "set-start") {
        playPrerecordedAudio(getLifecycleAudioUrl("set_start", locale), {
          priority: "normal",
        });
      } else if (code === "set-end") {
        playPrerecordedAudio(getLifecycleAudioUrl("set_end", locale), {
          priority: "normal",
        });
      } else if (code.startsWith("rule-") || code.length > 0) {
        const systemUrl = getSystemCueAudioUrl(code, locale);
        playPrerecordedAudio(systemUrl, {
          priority: "error",
        });
      }
    },
    [audio, locale, session.status, spec],
  );

  const getCueForError = useCallback(
    (
      code: string,
      severity: CueSeverity,
      fallbackMessage: string,
      metric?: string,
    ): ResolvedVoiceCue => {
      const style = resolveCoachingStyle(plan.coachingStyle);
      const feedbacks = voiceFeedbacks ?? spec?.voiceFeedbacks;
      return resolveVoiceFeedbackCue(
        feedbacks,
        code,
        severity,
        style,
        fallbackMessage,
        metric,
        locale,
      );
    },
    [locale, plan.coachingStyle, spec?.voiceFeedbacks, voiceFeedbacks],
  );

  const getCueTextForError = useCallback(
    (code: string, severity: CueSeverity, fallbackMessage: string, metric?: string): string =>
      getCueForError(code, severity, fallbackMessage, metric).text,
    [getCueForError],
  );

  const getAudioCooldownSec = useCallback(
    (severity: CueSeverity): number => getCooldownForSeverity(audioCooldownSeconds, severity),
    [audioCooldownSeconds],
  );

  const {
    abortSession,
    capturedCount,
    preserveCameraSet,
    clearSyncTimer,
    finishSession,
    finishSet,
    finishing,
    recordFormError,
  } = useWorkoutSessionSync({
    audio,
    camera,
    cameraBranch,
    elapsedSecRef,
    exercise,
    motion,
    plan,
    playCueByCode,
    session,
    spec,
  });

  const startSet = useCallback(
    (listening: boolean) => {
      if (!exercise) {
        return;
      }
      session.actions.startSet(exercise.durationSeconds);
      playCueByCode("set-start", listening);
      if (cameraBranch) {
        motion.stopCalibration();
        motion.startSet();
      }
    },
    [cameraBranch, exercise, motion, playCueByCode, session.actions],
  );

  const timed = isTimedExercise(exercise, spec);
  const target = timed ? session.setTotal : (exercise?.targetReps ?? 0);
  const measured = cameraBranch ? motion.repCount : timed ? session.setTotal - session.setLeft : 0;
  const completedValue =
    sessionStatus === "working" &&
    !session.setPaused &&
    capturedCount == null &&
    target > 0 &&
    measured >= target
      ? measured
      : null;

  const lastCameraKeyRef = useRef<string>("");
  const lastConfigKeyRef = useRef<string>("");
  const cameraSyncRunIdRef = useRef(0);
  const resetCameraSync = useCallback(() => {
    cameraSyncRunIdRef.current += 1;
    lastCameraKeyRef.current = "";
  }, []);
  const autoClosed = useRef(false);

  const syncEffects = useCallback(
    (node: HTMLElement | null) => {
      if (!node) return;

      const style = resolveCoachingStyle(plan.coachingStyle);
      const configKey = `${locale}:${style}`;
      if (configKey !== lastConfigKeyRef.current) {
        lastConfigKeyRef.current = configKey;
        motionRef.current.updateConfig({ lang: locale, style });
      }

      const activeCameraKey =
        wantCameraStream && spec
          ? `${exerciseId}-${Boolean(spec)}-${cameraOn}-${camera.isCustomVideo}-${camera.customVideoSrc ?? ""}`
          : "";

      if (activeCameraKey !== lastCameraKeyRef.current) {
        lastCameraKeyRef.current = activeCameraKey;
        cameraSyncRunIdRef.current += 1;
        const myRunId = cameraSyncRunIdRef.current;

        if (activeCameraKey && spec) {
          const activeSpec = spec;
          const cam = cameraRef.current;
          const mot = motionRef.current;
          void (async () => {
            // Pre-flight: check & download both rule + dialogue JSON before starting AI workout
            const [started] = await Promise.all([
              cam.start(),
              preloadMotionAssets({
                dialogueUrl: activeSpec.dialogueEngineUrl,
                exerciseId: activeSpec.exerciseId,
                exerciseName: exercise?.name,
                mode: "ai",
                rulesUrl: activeSpec.localRulesUrl,
              }),
            ]);
            if (myRunId !== cameraSyncRunIdRef.current) return;
            if (!started && !cam.isCustomVideo) {
              setManualForSet(true);
              toast.info("Camera is unavailable — this set is logged by hand.");
              return;
            }
            const kind = await mot.prepare(activeSpec, cam.videoRef.current, {
              lang: locale,
              style: resolveCoachingStyle(plan.coachingStyle),
            });
            if (myRunId !== cameraSyncRunIdRef.current) return;
            if (kind === "manual") {
              setManualForSet(true);
              toast.info("AI pose model unavailable — this set is logged by hand.");
              return;
            }
            setManualForSet(false);
            if (statusRef.current === "working") {
              mot.startSet();
            } else if (statusRef.current === "ready") {
              mot.startCalibration();
            }
          })();
        } else {
          cameraRef.current.stop();
          motionRef.current.stopCalibration();
        }
      }

      if (session.status === "resting") {
        motionRef.current.stopCalibration();
      }

      if (exercise && completedValue !== null && timed) {
        audio.stopCues();
        if (exercise.isWeighted || exercise.targetWeightKg > 0) reviewSet();
        else void finishSet(true, { actualSeconds: completedValue });
      }

      if (exercise && completedValue !== null && !timed) {
        if (motion.repCount !== lastTargetRepsRef.current) {
          lastTargetRepsRef.current = motion.repCount;
          if (autoFinishTimerRef.current !== null) {
            clearTimeout(autoFinishTimerRef.current);
            autoFinishTimerRef.current = null;
          }
        }

        if (!targetCompletedAnnouncedRef.current) {
          targetCompletedAnnouncedRef.current = true;
          audio.stopCues();
          playCueByCode("set-end", true);
        }

        if (autoFinishTimerRef.current === null) {
          autoFinishTimerRef.current = setTimeout(() => {
            autoFinishTimerRef.current = null;
            if (session.status === "working") {
              if (exercise.isWeighted || exercise.targetWeightKg > 0) reviewSet();
              else void finishSet(true);
            }
          }, 3000);
        }
      } else {
        targetCompletedAnnouncedRef.current = false;
        lastTargetRepsRef.current = 0;
        if (autoFinishTimerRef.current !== null) {
          clearTimeout(autoFinishTimerRef.current);
          autoFinishTimerRef.current = null;
        }
      }

      if (session.duration === "auto-close" && !autoClosed.current) {
        autoClosed.current = true;
        void finishSession(true);
      }

      if (session.status === "complete" && !finishing) {
        void finishSession(false);
      }

      return () => {
        clearSyncTimer();
        if (autoFinishTimerRef.current !== null) {
          clearTimeout(autoFinishTimerRef.current);
          autoFinishTimerRef.current = null;
        }
      };
    },
    [
      audio,
      camera.customVideoSrc,
      camera.isCustomVideo,
      completedValue,
      timed,
      cameraOn,
      clearSyncTimer,
      exercise,
      exerciseId,
      finishSession,
      finishSet,
      reviewSet,
      finishing,
      locale,
      motion.repCount,
      plan.coachingStyle,
      playCueByCode,
      session.duration,
      session.status,
      spec,
      wantCameraStream,
    ],
  );

  return {
    abortSession,
    completedValue,
    capturedCount,
    preserveCameraSet,
    cameraBranch,
    exercise,
    finishSession,
    finishSet,
    finishing,
    getAudioCooldownSec,
    getCueForError,
    getCueTextForError,
    manualForSet,
    online,
    playCueByCode,
    recordFormError,
    resetCameraSync,
    setManualForSet,
    spec,
    startSet,
    step,
    syncEffects,
  };
}
