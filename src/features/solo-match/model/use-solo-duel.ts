"use client";

import { useCallback, useRef, useState, useSyncExternalStore } from "react";

import { fetchMatchByIdClient } from "@/features/solo-match/api/solo-match-client";
import {
  advanceComboState,
  createInitialComboState,
} from "@/features/solo-match/domain/combo-tracker";
import type { ComboState } from "@/features/solo-match/domain/combo-tracker";
import {
  checkInDeadlineMs,
  DEFAULT_SOLO_CEILING_SECONDS,
  getSubmittedSoloParticipant,
  isActiveSoloMatch,
  soloRoundDeadlineMs,
} from "@/features/solo-match/domain/match-state";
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
import { cancelAllSpeech } from "@/features/workout/domain/audio-cues";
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
import {
  type AudioCooldownConfig,
  DEFAULT_AUDIO_COOLDOWN_SECONDS,
  getCooldownForSeverity,
  resolveAudioCooldownSeconds,
} from "@/shared/motion/rule-parser";

export type SoloStreamStatusLabel =
  | "WAITING"
  | "ACTIVE"
  | "SPECTATING"
  | "COMPLETED"
  | "DISCONNECTED";

type DuelFinishAction = "submit" | "forfeit";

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
  finishRequest?: { action: DuelFinishAction; phase: "pending" | "unconfirmed" };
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
  currentUserId: string;
  dialogueEngineUrl?: string;
  locale?: AppLocale;
  match: SoloMatchSummary | null;
  onnxPoseUrl?: string;
  onnxReidUrl?: string;
  planId?: string;
  recommendedCameraAngle: string;
}

export function useSoloDuel({
  coachingStyle,
  currentUserId,
  dialogueEngineUrl,
  locale = "vi",
  match,
  onnxPoseUrl,
  onnxReidUrl,
  planId,
  recommendedCameraAngle,
}: UseSoloDuelOptions) {
  const camera = useCameraStream();
  const [cameraAttempt, setCameraAttempt] = useState(0);
  const cameraRef = useRef(camera);
  cameraRef.current = camera;

  const coachingStyleRef = useRef(coachingStyle);
  coachingStyleRef.current = coachingStyle;

  const localeRef = useRef<AppLocale>(locale);
  localeRef.current = locale;

  const dialogueEngineUrlRef = useRef(dialogueEngineUrl);
  dialogueEngineUrlRef.current = dialogueEngineUrl;

  const cueAudioRef = useRef<HTMLAudioElement | null>(null);

  const initialPlayer = getSubmittedSoloParticipant(match, currentUserId);
  const submittedOnEntry = initialPlayer !== undefined;
  const initialOpponent = match?.participants.find((player) => player.userId !== currentUserId);
  const [recordedResult, setRecordedResult] = useState(() =>
    isActiveSoloMatch(match) ? null : match,
  );
  const [pose, setPose] = useState<Pose | null>(null);
  const [liveState, setLiveState] = useState<Omit<SoloDuelLiveState, "remainingCeilingSeconds">>(
    () => ({
      comboStreak: 0,
      connectionPhase: "connecting",
      currentAngle: 0,
      detectedErrors: [],
      hasStarted: match?.status === "IN_PROGRESS",
      isSettling: false,
      lastCoachCue: "",
      lastMilestone: null,
      lastRepConfirmedAtMs: 0,
      matchEnded: match !== null && !isActiveSoloMatch(match),
      myFormScore: 100,
      myStatus: submittedOnEntry ? "SPECTATING" : "WAITING",
      myValue: initialPlayer?.scoreValue ?? 0,
      opponentFormScore: 100,
      opponentStatus: initialOpponent?.isCompleted ? "COMPLETED" : "WAITING",
      opponentValue: submittedOnEntry ? (initialOpponent?.scoreValue ?? 0) : 0,
      personDetected: false,
      reconnectAttempt: 0,
      repPhase: "idle",
    }),
  );
  const [roundDeadline, setRoundDeadline] = useState(() =>
    match?.status === "IN_PROGRESS" ? soloRoundDeadlineMs(match) : 0,
  );
  const remainingCeilingSeconds = useInviteSeconds(roundDeadline);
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
  const audioPlayTokenRef = useRef(0);
  const audioCooldownsRef = useRef<AudioCooldownConfig>(DEFAULT_AUDIO_COOLDOWN_SECONDS);
  const cueAudioPlayingRef = useRef(false);
  const lastCueAudioEndedAtMsRef = useRef(0);
  const voiceFeedbacksRef = useRef<Record<string, VoiceFeedbackMetric> | null>(null);
  const matchEndedHandledRef = useRef(false);
  const hasStartedRef = useRef(liveState.hasStarted);
  const isSpectatingOrDoneRef = useRef(submittedOnEntry);
  const finishTimer = useRef<{
    action: DuelFinishAction;
    timer: ReturnType<typeof setTimeout>;
  } | null>(null);

  const clearFinishTimer = useCallback(() => {
    if (finishTimer.current) clearTimeout(finishTimer.current.timer);
    finishTimer.current = null;
  }, []);
  const subscribeFinishCleanup = useCallback(() => clearFinishTimer, [clearFinishTimer]);
  useSyncExternalStore(
    subscribeFinishCleanup,
    () => null,
    () => null,
  );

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

  const stopVoiceAudio = useCallback(() => {
    audioPlayTokenRef.current += 1;
    cueAudioPlayingRef.current = false;
    lastCueAudioEndedAtMsRef.current = 0;
    prevAudioCueRef.current = "";
    if (cueAudioRef.current) {
      cueAudioRef.current.onended = null;
      cueAudioRef.current.onerror = null;
      cueAudioRef.current.pause();
      cueAudioRef.current.currentTime = 0;
      cueAudioRef.current.src = "";
    }
    cancelAllSpeech();
  }, []);

  const stopAfterSubmission = useCallback(() => {
    stopVoiceAudio();
    if (isSpectatingOrDoneRef.current) return;
    isSpectatingOrDoneRef.current = true;
    stopPoseWorkerLoop();
    cameraRef.current.stop();
  }, [stopPoseWorkerLoop, stopVoiceAudio]);

  const saveRecordedResult = useCallback(
    (record: SoloMatchSummary) => {
      stopVoiceAudio();
      if (matchEndedHandledRef.current) return;
      matchEndedHandledRef.current = true;
      clearFinishTimer();
      stopAfterSubmission();
      setRecordedResult(record);
      setLiveState((prev) => ({
        ...prev,
        connectionPhase: "ended",
        isSettling: false,
        matchEnded: true,
        finishRequest: undefined,
      }));
    },
    [clearFinishTimer, stopAfterSubmission, stopVoiceAudio],
  );

  const matchId = match?.matchId;
  const shouldCheckSettlement =
    !liveState.matchEnded &&
    (liveState.finishRequest !== undefined ||
      liveState.isSettling ||
      (roundDeadline > 0 && remainingCeilingSeconds === 0) ||
      liveState.myStatus === "SPECTATING" ||
      liveState.myStatus === "COMPLETED");

  const subscribeSettlement = useCallback(() => {
    if (!shouldCheckSettlement || !matchId) return () => {};
    const id = matchId;
    const controller = new AbortController();
    let timer: ReturnType<typeof setTimeout>;

    async function checkSettlement() {
      const current = await fetchMatchByIdClient(id, controller.signal).catch(() => null);
      if (controller.signal.aborted || matchEndedHandledRef.current) return;
      if (current && !isActiveSoloMatch(current)) {
        saveRecordedResult(current);
        return;
      }
      const player = getSubmittedSoloParticipant(current, currentUserId);
      if (player && !isSpectatingOrDoneRef.current) {
        if (finishTimer.current?.action === "submit") clearFinishTimer();
        stopAfterSubmission();
        setLiveState((prev) => ({
          ...prev,
          myStatus: "SPECTATING",
          myValue: player.scoreValue,
          finishRequest: prev.finishRequest?.action === "submit" ? undefined : prev.finishRequest,
        }));
      }
      if (submittedOnEntry && current) {
        const opponent = current.participants.find(
          (participant) => participant.userId !== currentUserId,
        );
        setLiveState((prev) => ({
          ...prev,
          opponentStatus: opponent?.isCompleted ? "COMPLETED" : prev.opponentStatus,
          opponentValue: opponent?.scoreValue ?? prev.opponentValue,
        }));
      }
      timer = setTimeout(checkSettlement, 2000);
    }

    timer = setTimeout(checkSettlement, 2000);
    return () => {
      controller.abort();
      clearTimeout(timer);
    };
  }, [
    clearFinishTimer,
    currentUserId,
    matchId,
    shouldCheckSettlement,
    saveRecordedResult,
    stopAfterSubmission,
    submittedOnEntry,
  ]);
  useSyncExternalStore(
    subscribeSettlement,
    () => null,
    () => null,
  );

  // Connect Referee Stream & Camera + Pose Worker
  const subscribeSession = useCallback(() => {
    if (!isActiveSoloMatch(match) || checkInExpired || submittedOnEntry || recordedResult) {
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
        if (outcome === "started") {
          hasStartedRef.current = true;
          setLiveState((previous) => ({ ...previous, hasStarted: true }));
          const deadline = soloRoundDeadlineMs(match);
          setRoundDeadline((previous) => previous || deadline);
        }
        if (outcome === "completed" && !matchEndedHandledRef.current) {
          stopAfterSubmission();
          setLiveState((previous) => ({
            ...previous,
            connectionPhase: "ended",
            isSettling: true,
            matchEnded: false,
          }));
        }
      });
    }
    prevMyValueRef.current = 0;
    lastRepConfirmedAtMsRef.current = 0;
    comboStateRef.current = createInitialComboState();

    const client = new SoloRefereeClient();
    refereeClientRef.current = client;
    voiceFeedbacksRef.current = null;
    audioCooldownsRef.current = DEFAULT_AUDIO_COOLDOWN_SECONDS;
    cueAudioPlayingRef.current = false;
    lastCueAudioEndedAtMsRef.current = 0;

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
      const cooldownSec = getCooldownForSeverity(audioCooldownsRef.current, cueSeverity);
      const inCooldown =
        cueAudioPlayingRef.current || nowMs - lastCueAudioEndedAtMsRef.current < cooldownSec * 1000;

      const mappedMyStatus = mapStreamStatus(resp.myStatus);
      const mappedOppStatus = mapStreamStatus(resp.opponentStatus);
      const scoreConfirmed =
        mappedMyStatus === "SPECTATING" || mappedMyStatus === "COMPLETED" || resp.isCompleted;
      const sessionStopping = resp.matchEnded || scoreConfirmed || isSpectatingOrDoneRef.current;

      if (sessionStopping) {
        stopVoiceAudio();
      } else if (!primaryError) {
        prevAudioCueRef.current = "";
      } else if (cueKey && !inCooldown) {
        prevAudioCueRef.current = cueKey;
        if (resolvedCueObj.url && typeof Audio !== "undefined") {
          const el = cueAudioRef.current ?? new Audio();
          cueAudioRef.current = el;
          el.pause();
          el.currentTime = 0;
          cueAudioPlayingRef.current = true;
          const targetUrl = resolvedCueObj.url;
          audioPlayTokenRef.current += 1;
          const playToken = audioPlayTokenRef.current;

          let settled = false;
          const isCurrent = () => !settled && !cancelled && audioPlayTokenRef.current === playToken;
          const finishAudio = () => {
            if (!isCurrent()) {
              return;
            }
            settled = true;
            el.onended = null;
            el.onerror = null;
            cueAudioPlayingRef.current = false;
            lastCueAudioEndedAtMsRef.current = Date.now();
          };
          const fallbackOnce = () => {
            if (!isCurrent()) {
              return;
            }
            settled = true;
            el.onended = null;
            el.onerror = null;
            speakSoloAudioCue(primaryError, false, activeLocale, cooldownSec, () => {
              if (audioPlayTokenRef.current === playToken) {
                cueAudioPlayingRef.current = false;
                lastCueAudioEndedAtMsRef.current = Date.now();
              }
            });
          };

          void resolveCachedAudioUrl(targetUrl).then(
            (cachedSrc) => {
              if (!isCurrent()) {
                return;
              }
              el.src = cachedSrc;
              el.onended = finishAudio;
              el.onerror = fallbackOnce;
              void el.play().catch((error: unknown) => {
                if (error instanceof DOMException && error.name === "AbortError") {
                  return;
                }
                fallbackOnce();
              });
            },
            () => {
              if (audioPlayTokenRef.current === playToken) {
                cueAudioPlayingRef.current = false;
              }
            },
          );
        } else {
          speakSoloAudioCue(primaryError, false, activeLocale, cooldownSec);
        }
      }

      if (mappedMyStatus === "ACTIVE" || scoreConfirmed) {
        hasStartedRef.current = true;
      }

      if (scoreConfirmed) {
        if (finishTimer.current?.action === "submit") clearFinishTimer();
        stopAfterSubmission();
      }
      const hasStarted = hasStartedRef.current;
      if (hasStarted && !resp.matchEnded) {
        const now = Date.now();
        const plannedEnd = soloRoundDeadlineMs(match, now);
        const deadline =
          resp.remainingCeilingSeconds > 0
            ? Math.min(plannedEnd, now + resp.remainingCeilingSeconds * 1000)
            : plannedEnd;
        setRoundDeadline((previous) => (previous ? Math.min(previous, deadline) : deadline));
      }
      if (resp.matchEnded) {
        clearFinishTimer();
        stopAfterSubmission();
        if (hasStarted) triggerSoloHaptic([60, 40, 100]);
      }

      setLiveState((prev) => ({
        comboStreak: comboStateRef.current.streak,
        connectionPhase: resp.matchEnded ? "ended" : "connected",
        currentAngle: Math.round(resp.currentAngle || 0),
        detectedErrors,
        hasStarted,
        isSettling: prev.isSettling || (resp.matchEnded && hasStarted),
        lastCoachCue: resolvedCue || prev.lastCoachCue,
        lastMilestone: comboStateRef.current.lastMilestone,
        lastRepConfirmedAtMs: lastRepConfirmedAtMsRef.current,
        matchEnded: prev.matchEnded || (resp.matchEnded && !hasStarted),
        myFormScore: resp.myFormScore > 0 ? Math.round(resp.myFormScore) : prev.myFormScore,
        myStatus: scoreConfirmed
          ? mappedMyStatus === "COMPLETED"
            ? "COMPLETED"
            : "SPECTATING"
          : prev.myStatus === "SPECTATING" || prev.myStatus === "COMPLETED"
            ? prev.myStatus
            : mappedMyStatus,
        myValue:
          !scoreConfirmed && (prev.myStatus === "SPECTATING" || prev.myStatus === "COMPLETED")
            ? prev.myValue
            : resp.myConfirmedValue,
        opponentFormScore:
          resp.opponentFormScore > 0 ? Math.round(resp.opponentFormScore) : prev.opponentFormScore,
        opponentStatus: mappedOppStatus,
        opponentValue: resp.opponentValue,
        personDetected: resp.personDetected,
        reconnectAttempt: 0,
        repPhase: resp.repPhase || prev.repPhase,
        finishRequest:
          resp.matchEnded || (scoreConfirmed && prev.finishRequest?.action === "submit")
            ? undefined
            : prev.finishRequest,
      }));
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
      if (!cancelled && preloaded.dialogue) {
        audioCooldownsRef.current = resolveAudioCooldownSeconds(preloaded.dialogue);
        if (preloaded.dialogue.voice_feedbacks) {
          voiceFeedbacksRef.current = preloaded.dialogue.voice_feedbacks;
          const activeStyle = resolveCoachingStyle(coachingStyleRef.current);
          void preloadExerciseDialogueAudio(
            preloaded.dialogue.voice_feedbacks,
            localeRef.current,
            activeStyle,
          );
          scheduleBackgroundWorkoutAudioPreload(localeRef.current, activeStyle);
        }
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
                connectionPhase: prev.matchEnded || prev.isSettling ? "ended" : "error",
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
          timeCeilingSeconds: match.ceilingSeconds || DEFAULT_SOLO_CEILING_SECONDS,
        })
        .catch(() => {
          // Initial failure triggers SoloRefereeClient auto-reconnect via onReconnecting/onClose
        });

      if (isSpectatingOrDoneRef.current) return;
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
      stopVoiceAudio();
      stopPoseWorkerLoop();
      cameraRef.current.stop();
      client.close();
      refereeClientRef.current = null;
    };
  }, [
    cameraAttempt,
    checkInExpired,
    clearFinishTimer,
    match?.matchId,
    initialCheckInDeadline,
    match?.status,
    match?.exerciseId,
    match?.exerciseName,
    match?.challengeType,
    match?.ceilingSeconds,
    match?.startedAtIso,
    match?.timeoutAtIso,
    onnxPoseUrl,
    onnxReidUrl,
    planId,
    recordedResult,
    recommendedCameraAngle,
    stopAfterSubmission,
    stopPoseWorkerLoop,
    stopVoiceAudio,
    submittedOnEntry,
  ]);

  useSyncExternalStore(
    subscribeSession,
    () => true,
    () => true,
  );

  const finishDuel = useCallback(
    async (action: DuelFinishAction) => {
      if (isSpectatingOrDoneRef.current || finishTimer.current || matchEndedHandledRef.current) {
        return;
      }
      stopVoiceAudio();
      setLiveState((prev) => ({ ...prev, finishRequest: { action, phase: "pending" } }));
      function markUnconfirmed() {
        clearFinishTimer();
        setLiveState((prev) => ({ ...prev, finishRequest: { action, phase: "unconfirmed" } }));
      }
      const timer = setTimeout(markUnconfirmed, 8000);
      finishTimer.current = { action, timer };
      const client = refereeClientRef.current;
      const request = action === "submit" ? client?.submit() : client?.abort("USER_FORFEITED");
      const sent = await request?.catch(() => false);
      if (!sent && finishTimer.current?.timer === timer) markUnconfirmed();
    },
    [clearFinishTimer, stopVoiceAudio],
  );

  const leaveMatch = useCallback(async () => {
    stopVoiceAudio();
    if (!match?.matchId) {
      return null;
    }
    leftByMeRef.current = true;
    const error = await leaveSoloMatch(match.matchId);
    if (error) leftByMeRef.current = false;
    return error;
  }, [match?.matchId, stopVoiceAudio]);

  return {
    camera,
    checkInExpired,
    checkInSeconds,
    forfeitMatch: () => finishDuel("forfeit"),
    leaveMatch,
    liveState: { ...liveState, remainingCeilingSeconds },
    opponentLeft,
    pose,
    recordedResult,
    retryCamera: () => {
      setLiveState((prev) => ({ ...prev, connectionPhase: "connecting", reconnectAttempt: 0 }));
      setCameraAttempt((attempt) => attempt + 1);
    },
    submitScore: () => finishDuel("submit"),
  };
}
