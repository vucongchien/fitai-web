"use client";

import { useCallback, useRef, useState, useSyncExternalStore } from "react";

import {
  advanceComboState,
  createInitialComboState,
} from "@/features/solo-match/domain/combo-tracker";
import type { ComboState } from "@/features/solo-match/domain/combo-tracker";
import { checkInDeadlineMs } from "@/features/solo-match/domain/match-state";
import { speakSoloAudioCue, triggerSoloHaptic } from "@/features/solo-match/domain/solo-feedback";
import { SoloRefereeClient } from "@/features/solo-match/domain/solo-referee-client";
import { waitForCheckInOutcome } from "@/features/solo-match/model/check-in-outcome";
import { leaveSoloMatch } from "@/features/solo-match/model/leave-match";
import type { SoloMatchSummary } from "@/features/solo-match/model/solo-match.types";
import { useInviteSeconds } from "@/features/solo-match/model/use-invite-lobby";
import {
  preloadExerciseDialogueAudio,
  resolveCachedAudioUrl,
  scheduleBackgroundWorkoutAudioPreload,
} from "@/features/workout/domain/audio-cache";
import { preloadMotionAssets } from "@/features/workout/domain/motion-asset-loader";
import type { Pose } from "@/features/workout/domain/pose-metrics";
import { isInferenceResponse } from "@/features/workout/model/inference-protocol";
import {
  createInferenceWorker,
  INFERENCE_WASM_PATH,
  supportsInferenceWorker,
} from "@/features/workout/model/inference-worker";
import type {
  AppLocale,
  CoachingStyle,
  MotionSpec,
  VoiceFeedbackMetric,
} from "@/features/workout/model/live-session.types";
import { useCameraStream } from "@/features/workout/model/use-camera-stream";
import {
  resolveCoachingStyle,
  resolveVoiceFeedbackCue,
} from "@/features/workout/model/use-live-workout-effects";
import {
  ParticipantStreamStatus,
  SoloChallengeType,
} from "@/shared/api/gen/contracts/core/workout_execution/v1/message/workout_execution_messages_pb";
import type { StreamSoloMatchTrackingResponse } from "@/shared/api/gen/contracts/core/workout_execution/v1/message/workout_execution_messages_pb";

export type SoloStreamStatusLabel =
  | "WAITING"
  | "ACTIVE"
  | "SPECTATING"
  | "COMPLETED"
  | "DISCONNECTED";

export interface SoloDuelLiveState {
  comboStreak?: number;
  connectionPhase: "connecting" | "connected" | "reconnecting" | "ended" | "error";
  currentAngle: number;
  detectedErrors: string[];
  hasStarted: boolean;
  isSettling: boolean;
  lastCoachCue: string;
  lastMilestone?: number | null;
  lastRepConfirmedAtMs?: number;
  matchEnded: boolean;
  myFormScore: number;
  myStatus: SoloStreamStatusLabel;
  myValue: number;
  opponentFormScore: number;
  opponentStatus: SoloStreamStatusLabel;
  opponentValue: number;
  personDetected: boolean;
  reconnectAttempt: number;
  remainingCeilingSeconds: number;
  repPhase: string;
}

const FRAME_STREAM_INTERVAL_MS = 50;
const HEARTBEAT_INTERVAL_MS = 1000;

function mapStreamStatus(status: ParticipantStreamStatus): SoloStreamStatusLabel {
  switch (status) {
    case ParticipantStreamStatus.ACTIVE:
      return "ACTIVE";
    case ParticipantStreamStatus.SPECTATING:
      return "SPECTATING";
    case ParticipantStreamStatus.COMPLETED:
      return "COMPLETED";
    case ParticipantStreamStatus.DISCONNECTED:
      return "DISCONNECTED";
    case ParticipantStreamStatus.WAITING:
    case ParticipantStreamStatus.UNSPECIFIED:
    default:
      return "WAITING";
  }
}

export interface UseSoloDuelOptions {
  coachingStyle?: CoachingStyle;
  dialogueEngineUrl?: string;
  locale?: AppLocale;
  match: SoloMatchSummary | null;
  onMatchEnded?: (matchId: string) => void;
  onnxPoseUrl?: string;
  onnxReidUrl?: string;
  planId?: string;
  recommendedCameraAngle: string;
}

export function useSoloDuel({
  coachingStyle,
  dialogueEngineUrl,
  locale = "vi",
  match,
  onMatchEnded,
  onnxPoseUrl,
  onnxReidUrl,
  planId,
  recommendedCameraAngle,
}: UseSoloDuelOptions) {
  const camera = useCameraStream();
  const [cameraAttempt, setCameraAttempt] = useState(0);
  const cameraRef = useRef(camera);
  cameraRef.current = camera;

  const onMatchEndedRef = useRef(onMatchEnded);
  onMatchEndedRef.current = onMatchEnded;

  const coachingStyleRef = useRef(coachingStyle);
  coachingStyleRef.current = coachingStyle;

  const localeRef = useRef<AppLocale>(locale);
  localeRef.current = locale;

  const dialogueEngineUrlRef = useRef(dialogueEngineUrl);
  dialogueEngineUrlRef.current = dialogueEngineUrl;

  const cueAudioRef = useRef<HTMLAudioElement | null>(null);

  const [pose, setPose] = useState<Pose | null>(null);
  const [liveState, setLiveState] = useState<SoloDuelLiveState>(() => ({
    comboStreak: 0,
    connectionPhase: "connecting",
    currentAngle: 0,
    detectedErrors: [],
    hasStarted: match?.status === "IN_PROGRESS",
    isSettling: false,
    lastCoachCue: "",
    lastMilestone: null,
    lastRepConfirmedAtMs: 0,
    matchEnded: match?.status === "COMPLETED" || match?.status === "CANCELLED",
    myFormScore: 100,
    myStatus: "WAITING",
    myValue: 0,
    opponentFormScore: 100,
    opponentStatus: "WAITING",
    opponentValue: 0,
    personDetected: false,
    reconnectAttempt: 0,
    remainingCeilingSeconds: match?.ceilingSeconds ?? 300,
    repPhase: "idle",
  }));
  const [initialCheckInDeadline] = useState(() => checkInDeadlineMs(match));
  const checkInDeadline = liveState.hasStarted ? 0 : initialCheckInDeadline;
  const checkInSeconds = useInviteSeconds(
    checkInDeadline,
    match?.readyWindowMs === undefined
      ? (match?.checkInSeconds ?? 0)
      : Math.ceil(match.readyWindowMs / 1000),
  );
  const [closedCheckIn, setClosedCheckIn] = useState<{ matchId: string; opponentLeft: boolean }>();
  const checkInExpired =
    !liveState.hasStarted && !!match && closedCheckIn?.matchId === match.matchId;
  const opponentLeft = checkInExpired && closedCheckIn?.opponentLeft === true;
  const leftByMeRef = useRef(false);
  const refereeClientRef = useRef<SoloRefereeClient | null>(null);
  const workerRef = useRef<Worker | null>(null);
  const rafIdRef = useRef<number | null>(null);
  const pendingFrameRef = useRef(false);
  const lastFrameSentMsRef = useRef(0);
  const prevMyValueRef = useRef(0);
  const comboStateRef = useRef<ComboState>(createInitialComboState());
  const lastRepConfirmedAtMsRef = useRef(0);
  const prevAudioCueRef = useRef("");
  const voiceFeedbacksRef = useRef<Record<string, VoiceFeedbackMetric> | null>(null);
  const matchEndedHandledRef = useRef(false);
  const hasStartedRef = useRef(liveState.hasStarted);
  hasStartedRef.current = liveState.hasStarted;
  const isSpectatingOrDoneRef = useRef(false);
  const settlementTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const stopPoseWorkerLoop = useCallback(() => {
    if (rafIdRef.current !== null) {
      cancelAnimationFrame(rafIdRef.current);
      rafIdRef.current = null;
    }
    pendingFrameRef.current = false;
    if (workerRef.current) {
      try {
        workerRef.current.postMessage({ mode: "idle", type: "mode" });
        workerRef.current.terminate();
      } catch {
        // ignore termination errors
      }
      workerRef.current = null;
    }
    setPose(null);
  }, []);

  // Connect Referee Stream & Camera + Pose Worker
  const subscribeSession = useCallback(() => {
    if (!match || match.status === "COMPLETED" || match.status === "CANCELLED" || checkInExpired) {
      return () => {};
    }

    if (!supportsInferenceWorker()) {
      setLiveState((previous) => ({ ...previous, connectionPhase: "error" }));
      return () => {};
    }

    let cancelled = false;
    const checkInRequest = new AbortController();
    if (match.status === "PENDING_READY" && initialCheckInDeadline > 0) {
      void waitForCheckInOutcome({
        deadlineMs: initialCheckInDeadline,
        matchId: match.matchId,
        signal: checkInRequest.signal,
      }).then((outcome) => {
        if (outcome === "left" && leftByMeRef.current) return;
        if (outcome === "left" || outcome === "cancelled" || outcome === "expired") {
          setClosedCheckIn({ matchId: match.matchId, opponentLeft: outcome === "left" });
        }
        if (outcome === "started") setLiveState((previous) => ({ ...previous, hasStarted: true }));
        if (outcome === "completed") onMatchEndedRef.current?.(match.matchId);
      });
    }
    matchEndedHandledRef.current = false;
    isSpectatingOrDoneRef.current = false;
    prevMyValueRef.current = 0;
    lastRepConfirmedAtMsRef.current = 0;
    comboStateRef.current = createInitialComboState();

    const client = new SoloRefereeClient();
    refereeClientRef.current = client;
    voiceFeedbacksRef.current = null;

    const handleRefereeResponse = (resp: StreamSoloMatchTrackingResponse) => {
      if (cancelled) {
        return;
      }

      const nowMs = Date.now();
      const repIncremented = resp.myConfirmedValue > prevMyValueRef.current;
      if (repIncremented) {
        prevMyValueRef.current = resp.myConfirmedValue;
        lastRepConfirmedAtMsRef.current = nowMs;
        triggerSoloHaptic(35);
      }

      const detectedErrors = resp.detectedErrors ?? [];
      comboStateRef.current = advanceComboState(comboStateRef.current, {
        hasFormError: detectedErrors.length > 0,
        nowMs,
        repIncremented,
      });

      const effectiveStyle = resolveCoachingStyle(coachingStyleRef.current);
      const activeLocale = localeRef.current;
      const primaryError = detectedErrors[0];
      const cueSeverity = resp.isValidForm ? 1 : 2;
      const resolvedCueObj = primaryError
        ? resolveVoiceFeedbackCue(
            voiceFeedbacksRef.current,
            primaryError,
            cueSeverity,
            effectiveStyle,
            primaryError,
            undefined,
            activeLocale,
          )
        : {
            text: "",
            url: "",
          };
      const resolvedCue = resolvedCueObj.text;
      const cueKey = resolvedCueObj.url || resolvedCue;

      if (!primaryError) {
        prevAudioCueRef.current = "";
      } else if (cueKey && cueKey !== prevAudioCueRef.current) {
        prevAudioCueRef.current = cueKey;
        if (resolvedCueObj.url && typeof Audio !== "undefined") {
          const el = cueAudioRef.current ?? new Audio();
          cueAudioRef.current = el;
          el.pause();
          el.currentTime = 0;
          const targetUrl = resolvedCueObj.url;
          void resolveCachedAudioUrl(targetUrl).then((cachedSrc) => {
            if (prevAudioCueRef.current !== cueKey) {
              return;
            }
            el.src = cachedSrc;
            void el.play().catch(() => {
              if (resolvedCue) {
                speakSoloAudioCue(resolvedCue, false, activeLocale);
              }
            });
          });
        } else if (resolvedCue) {
          speakSoloAudioCue(resolvedCue, false, activeLocale);
        }
      }

      const mappedMyStatus = mapStreamStatus(resp.myStatus);
      const mappedOppStatus = mapStreamStatus(resp.opponentStatus);

      if (
        (mappedMyStatus === "SPECTATING" || mappedMyStatus === "COMPLETED" || resp.isCompleted) &&
        !isSpectatingOrDoneRef.current
      ) {
        isSpectatingOrDoneRef.current = true;
        stopPoseWorkerLoop();
        cameraRef.current.stop();
      }

      setLiveState((prev) => ({
        comboStreak: comboStateRef.current.streak,
        connectionPhase: resp.matchEnded ? "ended" : "connected",
        currentAngle: Math.round(resp.currentAngle || 0),
        detectedErrors,
        hasStarted:
          prev.hasStarted || mappedMyStatus === "ACTIVE" || mappedMyStatus === "SPECTATING",
        isSettling: prev.isSettling || resp.matchEnded,
        lastCoachCue: resolvedCue || prev.lastCoachCue,
        lastMilestone: comboStateRef.current.lastMilestone,
        lastRepConfirmedAtMs: lastRepConfirmedAtMsRef.current,
        matchEnded: resp.matchEnded,
        myFormScore: resp.myFormScore > 0 ? Math.round(resp.myFormScore) : prev.myFormScore,
        myStatus: resp.isCompleted && mappedMyStatus === "ACTIVE" ? "SPECTATING" : mappedMyStatus,
        myValue: resp.myConfirmedValue,
        opponentFormScore:
          resp.opponentFormScore > 0 ? Math.round(resp.opponentFormScore) : prev.opponentFormScore,
        opponentStatus: mappedOppStatus,
        opponentValue: resp.opponentValue,
        personDetected: resp.personDetected,
        reconnectAttempt: 0,
        remainingCeilingSeconds:
          resp.remainingCeilingSeconds > 0
            ? resp.remainingCeilingSeconds
            : prev.remainingCeilingSeconds,
        repPhase: resp.repPhase || prev.repPhase,
      }));

      if (resp.matchEnded && !matchEndedHandledRef.current) {
        matchEndedHandledRef.current = true;
        stopPoseWorkerLoop();
        cameraRef.current.stop();
        // Cancelled before it started: the check-in poll shows why, so there is no result page.
        if (!hasStartedRef.current) {
          setLiveState((prev) => ({ ...prev, connectionPhase: "ended", matchEnded: true }));
          return;
        }
        triggerSoloHaptic([60, 40, 100]);
        setLiveState((prev) => ({
          ...prev,
          connectionPhase: "ended",
          isSettling: true,
          matchEnded: true,
        }));
        if (settlementTimerRef.current) {
          clearTimeout(settlementTimerRef.current);
        }
        settlementTimerRef.current = setTimeout(() => {
          onMatchEndedRef.current?.(match.matchId);
        }, 1500);
      }
    };

    const challengeType =
      match.challengeType === "DURATION" ? SoloChallengeType.DURATION : SoloChallengeType.REPS;

    const heartbeatTimer = setInterval(() => {
      if (cancelled || isSpectatingOrDoneRef.current || !client.isConnected) {
        return;
      }
      const now = performance.now();
      if (now - lastFrameSentMsRef.current >= HEARTBEAT_INTERVAL_MS) {
        lastFrameSentMsRef.current = now;
        void client.sendFrame([], Date.now(), recommendedCameraAngle || "side");
      }
    }, HEARTBEAT_INTERVAL_MS);

    // Pre-flight dialogue download runs in parallel with stream & camera so slow CDN never blocks Solo
    const preloadPromise = preloadMotionAssets({
      dialogueUrl: dialogueEngineUrlRef.current,
      exerciseId: match.exerciseId,
      exerciseName: match.exerciseName,
      mode: "solo",
    }).then((preloaded) => {
      if (!cancelled && preloaded.dialogue?.voice_feedbacks) {
        voiceFeedbacksRef.current = preloaded.dialogue.voice_feedbacks;
        const activeStyle = resolveCoachingStyle(coachingStyleRef.current);
        void preloadExerciseDialogueAudio(
          preloaded.dialogue.voice_feedbacks,
          localeRef.current,
          activeStyle,
        );
        scheduleBackgroundWorkoutAudioPreload(localeRef.current, activeStyle);
      }
      return preloaded;
    });

    void (async () => {
      const started = await cameraRef.current.start("user");
      if (!started || cancelled || !supportsInferenceWorker()) {
        return;
      }

      void client
        .connect({
          cameraAngle: recommendedCameraAngle || "side",
          challengeType,
          exerciseId: match.exerciseId || "push_up",
          matchId: match.matchId,
          planId: planId || `solo-${match.matchId}`,
          onClose: () => {
            if (!cancelled && !matchEndedHandledRef.current) {
              setLiveState((prev) => ({
                ...prev,
                connectionPhase: prev.matchEnded ? "ended" : "error",
              }));
            }
          },
          onConnected: () => {
            if (!cancelled) {
              setLiveState((prev) => ({
                ...prev,
                connectionPhase: prev.matchEnded ? "ended" : "connected",
                reconnectAttempt: 0,
              }));
            }
          },
          onError: (err) => {
            console.warn("[useSoloDuel] Referee stream error:", err.message);
          },
          onReconnecting: (attempt) => {
            if (!cancelled) {
              setLiveState((prev) => ({
                ...prev,
                connectionPhase: "reconnecting",
                reconnectAttempt: attempt,
              }));
            }
          },
          onResponse: handleRefereeResponse,
          timeCeilingSeconds: match.ceilingSeconds || 300,
        })
        .catch(() => {
          // Initial failure triggers SoloRefereeClient auto-reconnect via onReconnecting/onClose
        });

      try {
        const worker = createInferenceWorker("fitai-solo-inference");
        workerRef.current = worker;

        // REAL FLOW: Use 100% backend model URLs, commented out local fallback
        const targetPoseUrl = onnxPoseUrl || ""; // /* fallback: "/models/halpe_best.onnx" */
        const targetReidUrl = onnxReidUrl || ""; // /* fallback: "/models/osnet_x0_25_msmt17.onnx" */

        const preloaded = await Promise.race([
          preloadPromise,
          new Promise<null>((resolve) => setTimeout(() => resolve(null), 2000)),
        ]);
        if (cancelled) {
          return;
        }
        const spec: MotionSpec = {
          cueCooldownSec: {},
          cues: [],
          dialogueEngineUrl: preloaded?.dialogueUrl || dialogueEngineUrlRef.current || "",
          exerciseId: match.exerciseId || "push_up",
          localRulesUrl: "",
          onnxPoseUrl: targetPoseUrl,
          onnxReidUrl: targetReidUrl,
          recommendedCameraAngle: recommendedCameraAngle || "side",
          rep_type: match.challengeType === "DURATION" ? "timed" : "rep",
          romRange: {
            endDeg: 90,
            joints: ["left_shoulder", "left_elbow", "left_wrist"],
            startDeg: 170,
          },
          rules: [],
        };

        worker.onmessage = (evt: MessageEvent) => {
          if (cancelled || !isInferenceResponse(evt.data)) {
            return;
          }
          const msg = evt.data;
          if (msg.type === "ready") {
            worker.postMessage({ mode: "set", type: "mode" });
            let lastVideoTime = -1;
            const loop = () => {
              if (cancelled || isSpectatingOrDoneRef.current) {
                return;
              }
              const video = cameraRef.current.videoRef.current;
              if (
                !pendingFrameRef.current &&
                video &&
                video.videoWidth > 0 &&
                video.videoHeight > 0
              ) {
                const currentTime = video.currentTime;
                const isVideoFile = Boolean(video.src);
                if (
                  !isVideoFile ||
                  (!video.paused && Math.abs(currentTime - lastVideoTime) > 0.001)
                ) {
                  lastVideoTime = currentTime;
                  pendingFrameRef.current = true;
                  createImageBitmap(video).then(
                    (bitmap) => {
                      if (!cancelled && workerRef.current) {
                        workerRef.current.postMessage({ bitmap, type: "frame" }, [bitmap]);
                      } else {
                        bitmap.close();
                      }
                    },
                    () => {
                      pendingFrameRef.current = false;
                    },
                  );
                }
              }
              rafIdRef.current = requestAnimationFrame(loop);
            };
            rafIdRef.current = requestAnimationFrame(loop);
          } else if (msg.type === "init-failed") {
            console.error("[useSoloDuel] ONNX pose worker failed to initialize:", msg.message);
            pendingFrameRef.current = false;
          } else if (msg.type === "frame-done") {
            pendingFrameRef.current = false;
          } else if (msg.type === "event" && msg.event.type === "pose") {
            const detectedPose = msg.event.pose;
            setPose(detectedPose);
            if (detectedPose && !isSpectatingOrDoneRef.current) {
              const now = performance.now();
              if (now - lastFrameSentMsRef.current >= FRAME_STREAM_INTERVAL_MS) {
                lastFrameSentMsRef.current = now;
                const video = cameraRef.current.videoRef.current;
                const sw = Math.max(1, detectedPose.sourceWidth || video?.videoWidth || 1);
                const sh = Math.max(1, detectedPose.sourceHeight || video?.videoHeight || 1);
                const scale = Math.max(sw, sh);
                const normKeypoints = detectedPose.keypoints.map((k) => ({
                  score: k.score > 0.4 && k.score < 0.52 ? 0.52 : k.score,
                  x: k.x / scale,
                  y: k.y / scale,
                }));
                void refereeClientRef.current?.sendFrame(
                  normKeypoints,
                  Date.now(),
                  recommendedCameraAngle || "side",
                );
              }
            }
          }
        };

        worker.postMessage({
          lang: localeRef.current,
          spec,
          style: resolveCoachingStyle(coachingStyleRef.current),
          type: "init",
          wasmPaths: INFERENCE_WASM_PATH,
        });
      } catch {
        // Worker unavailable in environment; camera and referee connection remain active
      }
    })();

    return () => {
      cancelled = true;
      checkInRequest.abort();
      clearInterval(heartbeatTimer);
      if (settlementTimerRef.current) {
        clearTimeout(settlementTimerRef.current);
        settlementTimerRef.current = null;
      }
      if (cueAudioRef.current) {
        cueAudioRef.current.pause();
        cueAudioRef.current.src = "";
      }
      stopPoseWorkerLoop();
      cameraRef.current.stop();
      client.close();
      refereeClientRef.current = null;
    };
  }, [
    cameraAttempt,
    checkInExpired,
    match?.matchId,
    initialCheckInDeadline,
    match?.status,
    match?.exerciseId,
    match?.exerciseName,
    match?.challengeType,
    match?.ceilingSeconds,
    onnxPoseUrl,
    onnxReidUrl,
    planId,
    recommendedCameraAngle,
    stopPoseWorkerLoop,
  ]);

  useSyncExternalStore(
    subscribeSession,
    () => true,
    () => true,
  );

  // Second-by-second countdown interval for match ceiling timer
  const isCeilingTicking =
    liveState.hasStarted && !liveState.matchEnded && liveState.myStatus !== "COMPLETED";
  const subscribeCeilingTimer = useCallback(() => {
    if (!isCeilingTicking) {
      return () => {};
    }
    const timer = setInterval(() => {
      setLiveState((prev) => {
        if (prev.remainingCeilingSeconds <= 0 || prev.matchEnded) {
          return prev;
        }
        return {
          ...prev,
          remainingCeilingSeconds: prev.remainingCeilingSeconds - 1,
        };
      });
    }, 1000);
    return () => clearInterval(timer);
  }, [isCeilingTicking]);

  useSyncExternalStore(
    subscribeCeilingTimer,
    () => liveState.remainingCeilingSeconds,
    () => 300,
  );

  const submitScore = useCallback(async () => {
    isSpectatingOrDoneRef.current = true;
    stopPoseWorkerLoop();
    camera.stop();
    setLiveState((prev) => ({
      ...prev,
      myStatus: "SPECTATING",
    }));
    await refereeClientRef.current?.submit();
  }, [camera, stopPoseWorkerLoop]);

  const forfeitMatch = useCallback(async () => {
    isSpectatingOrDoneRef.current = true;
    stopPoseWorkerLoop();
    camera.stop();
    await refereeClientRef.current?.abort("USER_FORFEITED");
    refereeClientRef.current?.close();
    if (match?.matchId) {
      onMatchEnded?.(match.matchId);
    }
  }, [camera, match?.matchId, onMatchEnded, stopPoseWorkerLoop]);

  const leaveMatch = useCallback(async () => {
    if (!match?.matchId) {
      return null;
    }
    leftByMeRef.current = true;
    const error = await leaveSoloMatch(match.matchId);
    if (error) leftByMeRef.current = false;
    return error;
  }, [match?.matchId]);

  return {
    camera,
    checkInExpired,
    checkInSeconds,
    forfeitMatch,
    leaveMatch,
    liveState,
    opponentLeft,
    pose,
    retryCamera: () => {
      setLiveState((prev) => ({ ...prev, connectionPhase: "connecting", reconnectAttempt: 0 }));
      setCameraAttempt((attempt) => attempt + 1);
    },
    submitScore,
  };
}
