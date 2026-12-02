import { create } from "@bufbuild/protobuf";
import {
  LogWorkoutSetRequestSchema,
  RepLogSchema,
  type LogWorkoutSetRequest,
} from "@fitai/contracts/contracts/core/workout_execution/v1/message/workout_execution_messages_pb";
import { EdgeRefereeSession, type EdgeFrameUpdate } from "@fitai/motion/edge-referee";
import { useFocusEffect } from "expo-router";
import { speak, stop } from "expo-speech";
import { useCallback, useRef, useState } from "react";
import { Alert } from "react-native";

import { useAuth, useClients } from "../auth/provider";
import { CameraCapture, preparePose, preparePoseModel, type PoseSource } from "../camera/capture";
import { FrameGate } from "../camera/frame-gate";
import { loadMotionRule } from "../camera/motion-rule";
import type { PoseFrame } from "../camera/native-pose";
import { Action, Body, ErrorMessage, Loading } from "../ui/primitives";
import type { CameraKey } from "./camera-checkpoint-store";
import { cameraCheckpoints } from "./camera-checkpoints";

type Tracker = {
  referee: EdgeRefereeSession;
  gate: FrameGate;
  frames: number;
  valid: number;
  base: LogWorkoutSetRequest;
  calibrated: boolean;
};

function trackedRequest(current: Tracker, timed: boolean) {
  const telemetry = current.referee.buildSetTelemetry(current.valid / Math.max(1, current.frames));
  if (
    !Number.isInteger(telemetry.countedReps) ||
    telemetry.countedReps < 1 ||
    telemetry.formScore === null ||
    telemetry.formScore === undefined ||
    !Number.isFinite(telemetry.formScore)
  )
    throw new Error("Complete a valid movement before saving this result.");
  return create(LogWorkoutSetRequestSchema, {
    ...current.base,
    actualReps: timed ? 0 : telemetry.countedReps,
    actualDurationSeconds: timed ? telemetry.countedReps : 0,
    cameraAngle: current.referee.getRule().recommendedCameraAngle || "side",
    formScore: telemetry.formScore,
    reps: timed ? [] : telemetry.reps.map((rep) => create(RepLogSchema, rep)),
  });
}

export function TrackedSet({
  exerciseId,
  exerciseName,
  checkpointKey,
  timed,
  disabled,
  buildRequest,
  onSave,
  onKeep,
  onRestore,
  onModeChange,
}: {
  exerciseId: string;
  exerciseName: string;
  checkpointKey: CameraKey;
  timed: boolean;
  disabled: boolean;
  buildRequest: (value: number) => LogWorkoutSetRequest;
  onSave: (request: LogWorkoutSetRequest) => Promise<void>;
  onKeep: (request: LogWorkoutSetRequest) => Promise<void>;
  onRestore: (request: LogWorkoutSetRequest) => void;
  onModeChange: (active: boolean) => void;
}) {
  const clients = useClients();
  const { userId, accountSignal } = useAuth();
  const scope = useRef<AbortController | undefined>(undefined);
  const tracker = useRef<Tracker | undefined>(undefined);
  const busy = useRef(false);
  const tracking = useRef(false);
  const lastCheckpoint = useRef(0);
  const lastSpoken = useRef({ cue: "", time: 0 });
  const [voice, setVoice] = useState(false);
  const [capture, setCapture] = useState<{ path: string; source: PoseSource }>();
  const [facing, setFacing] = useState<"front" | "rear">("rear");
  const [pending, setPending] = useState(false);
  const [result, setResult] = useState<EdgeFrameUpdate>();
  const [savedValue, setSavedValue] = useState(0);
  const [error, setError] = useState("");
  const pause = useCallback((message?: string) => {
    tracking.current = false;
    void stop().catch(() => undefined);
    setCapture(undefined);
    if (message) setError(message);
  }, []);
  useFocusEffect(
    useCallback(() => {
      const controller = new AbortController();
      scope.current = controller;
      if (userId && accountSignal) {
        setPending(true);
        void cameraCheckpoints
          .read(userId, checkpointKey, accountSignal)
          .then((stored) => {
            if (controller.signal.aborted || accountSignal.aborted) return;
            onModeChange(Boolean(stored || tracker.current));
            if (stored) {
              setSavedValue(stored.request.actualReps || stored.request.actualDurationSeconds);
              onRestore(stored.request);
            }
          })
          .catch(() => {
            if (!controller.signal.aborted && !accountSignal.aborted) {
              onModeChange(Boolean(tracker.current));
              setError(
                "Saved camera progress could not be checked. Review or discard it before starting camera tracking.",
              );
            }
          })
          .finally(() => {
            if (!controller.signal.aborted) setPending(false);
          });
      }
      return () => {
        controller.abort();
        tracking.current = false;
        void stop().catch(() => undefined);
        scope.current = undefined;
        setCapture(undefined);
        onModeChange(false);
      };
    }, [
      userId,
      accountSignal,
      checkpointKey.sessionId,
      checkpointKey.exerciseId,
      checkpointKey.setNumber,
      onModeChange,
      onRestore,
    ]),
  );

  async function prepare(source?: PoseSource) {
    if (busy.current || !scope.current || !accountSignal || !userId) return;
    const lifetime = scope.current;
    const controller = new AbortController();
    const cancel = () => controller.abort();
    accountSignal.addEventListener("abort", cancel, { once: true });
    lifetime.signal.addEventListener("abort", cancel, { once: true });
    busy.current = true;
    setPending(true);
    setError("");
    try {
      const base = buildRequest(1);
      const [modelPath, rule, stored] = await Promise.all([
        source?.kind === "camera"
          ? preparePose()
          : source?.kind === "video"
            ? preparePoseModel()
            : Promise.resolve(""),
        loadMotionRule(clients, exerciseId, exerciseName, controller.signal),
        cameraCheckpoints.read(userId, checkpointKey, controller.signal),
      ]);
      if (controller.signal.aborted) return;
      if ((rule.challengeType === "DURATION") !== timed)
        throw new Error("These camera rules use a different measurement. Use the manual recorder.");
      const previous = tracker.current;
      const saved =
        previous && previous.referee.getConfirmedValue() > 0
          ? {
              tracker: previous.referee.checkpoint(),
              request: previous.base,
              frames: previous.frames,
              valid: previous.valid,
            }
          : stored;
      const referee = new EdgeRefereeSession(rule, rule.recommendedCameraAngle);
      if (saved) {
        referee.restoreCheckpoint(saved.tracker);
        if (saved.request.targetDurationSeconds > 0 !== timed)
          throw new Error("The saved measurement does not match this workout.");
      }
      tracker.current = {
        referee,
        gate: new FrameGate(),
        frames: saved?.frames ?? 0,
        valid: saved?.valid ?? 0,
        base: saved?.request ?? base,
        calibrated: false,
      };
      lastCheckpoint.current = referee.getConfirmedValue();
      if (stored) setSavedValue(stored.tracker.value);
      onModeChange(true);
      if (saved) {
        const request = trackedRequest(tracker.current, timed);
        onRestore(request);
        setResult(referee.recoveryFrame());
      } else setResult(undefined);
      if (source && !saved?.tracker.completed) {
        tracking.current = true;
        setCapture({ path: modelPath, source });
      }
    } catch (cause) {
      if (!controller.signal.aborted)
        setError(cause instanceof Error ? cause.message : "Camera tracking could not start.");
    } finally {
      controller.abort();
      accountSignal.removeEventListener("abort", cancel);
      lifetime.signal.removeEventListener("abort", cancel);
      busy.current = false;
      if (!lifetime.signal.aborted) setPending(false);
    }
  }

  async function chooseVideo() {
    if (busy.current || !scope.current || !accountSignal) return;
    const lifetime = scope.current;
    busy.current = true;
    setPending(true);
    setError("");
    try {
      const { launchImageLibraryAsync } = await import("expo-image-picker");
      const picked = await launchImageLibraryAsync({ mediaTypes: ["videos"] });
      const uri = picked.assets?.[0]?.uri;
      if (uri && !lifetime.signal.aborted && !accountSignal.aborted) {
        busy.current = false;
        await prepare({ kind: "video", uri });
      }
    } catch (failure) {
      if (!lifetime.signal.aborted && !accountSignal.aborted)
        setError(failure instanceof Error ? failure.message : "The video could not be opened.");
    } finally {
      busy.current = false;
      if (!lifetime.signal.aborted && !accountSignal.aborted) setPending(false);
    }
  }

  function frame(value: PoseFrame) {
    const current = tracker.current;
    const lifetime = scope.current;
    if (
      !current ||
      !tracking.current ||
      disabled ||
      busy.current ||
      !lifetime ||
      !accountSignal ||
      accountSignal.aborted ||
      !userId
    )
      return;
    if (!current.gate.accept(value)) {
      if (current.valid > 0) current.frames++;
      if (current.calibrated) {
        current.calibrated = false;
        current.referee.resetCaptureSegment();
        setResult(current.referee.recoveryFrame());
      }
      return;
    }
    current.calibrated = true;
    current.frames++;
    current.valid++;
    const update = current.referee.processKeypoints(value.keypoints, value.timestampMs);
    setResult(update);
    const count = current.referee.getConfirmedValue();
    const cue = update.audioCue || (count > lastCheckpoint.current ? String(count) : "");
    const now = Date.now();
    if (
      voice &&
      cue &&
      now - lastSpoken.current.time >= 2000 &&
      (cue !== lastSpoken.current.cue || now - lastSpoken.current.time >= 6000)
    ) {
      lastSpoken.current = { cue, time: now };
      speak(cue);
    }
    if (count <= 0 || count === lastCheckpoint.current) return;
    lastCheckpoint.current = count;
    try {
      const checkpoint = {
        request: trackedRequest(current, timed),
        tracker: current.referee.checkpoint(),
        frames: current.frames,
        valid: current.valid,
      };
      void cameraCheckpoints
        .write(userId, checkpoint, accountSignal)
        .then(() => {
          if (!lifetime.signal.aborted && !accountSignal.aborted) setSavedValue(count);
        })
        .catch(() => {
          if (!lifetime.signal.aborted && !accountSignal.aborted)
            pause(
              "Camera progress could not be kept on this device. Review this result before continuing.",
            );
        });
    } catch (cause) {
      pause(cause instanceof Error ? cause.message : "Camera progress could not be kept.");
    }
  }

  async function record(action: typeof onSave) {
    const current = tracker.current;
    if (!current || busy.current) return;
    busy.current = true;
    setError("");
    try {
      if (current.valid / Math.max(1, current.frames) < 0.5)
        throw new Error(
          "Not enough valid movement was tracked. Resume calibration or record the set manually.",
        );
      await action(trackedRequest(current, timed));
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "This result could not be saved.");
    } finally {
      busy.current = false;
    }
  }

  async function discard() {
    if (busy.current || !userId || !accountSignal || !scope.current) return;
    const lifetime = scope.current;
    busy.current = true;
    try {
      pause();
      await cameraCheckpoints.remove(userId, checkpointKey, accountSignal);
      if (lifetime.signal.aborted || accountSignal.aborted) return;
      tracker.current = undefined;
      lastCheckpoint.current = 0;
      setResult(undefined);
      setSavedValue(0);
      setError("");
      onModeChange(false);
    } catch {
      if (!lifetime.signal.aborted) setError("Saved camera progress could not be removed.");
    } finally {
      busy.current = false;
    }
  }

  return (
    <>
      {error ? <ErrorMessage>{error}</ErrorMessage> : null}
      {pending ? <Loading label="Loading camera, rules and saved progress…" /> : null}
      {capture ? (
        <>
          <CameraCapture
            key={capture.source.kind === "camera" ? capture.source.facing : capture.source.uri}
            modelPath={capture.path}
            source={capture.source}
            onFrame={frame}
            onStop={pause}
            onVideoEnded={() => pause()}
          />
          {capture.source.kind === "camera" ? (
            <Action
              title={facing === "rear" ? "Switch to front camera" : "Switch to rear camera"}
              variant="secondary"
              disabled={disabled || pending}
              onPress={() => {
                const next = facing === "rear" ? "front" : "rear";
                pause();
                setFacing(next);
                void prepare({ kind: "camera", facing: next });
              }}
            />
          ) : null}
          <Action
            title={voice ? "Mute voice guide" : "Enable voice guide"}
            variant="secondary"
            onPress={() => {
              setVoice(!voice);
              if (voice) void stop().catch(() => undefined);
            }}
          />
          <Action title="Finish tracking and review" variant="secondary" onPress={() => pause()} />
        </>
      ) : (
        <>
          <Action
            title={result ? "Resume camera tracking" : "Start or resume camera tracking"}
            variant="secondary"
            disabled={disabled || pending}
            onPress={() => {
              void prepare({ kind: "camera", facing });
            }}
          />
          <Action
            title="Analyze a saved video"
            variant="secondary"
            disabled={disabled || pending}
            onPress={() => {
              void chooseVideo();
            }}
          />
        </>
      )}
      {!capture && savedValue > 0 && !result ? (
        <Action
          title="Review saved camera result"
          variant="secondary"
          disabled={disabled || pending}
          onPress={() => {
            void prepare();
          }}
        />
      ) : null}
      {result ? (
        <>
          <Body>
            Tracked: {timed ? result.holdDurationSeconds : result.repCount}{" "}
            {timed ? "seconds" : "reps"} · Form {Math.round(result.formScore)} · {result.repPhase}
          </Body>
          <Body>
            {result.personDetected
              ? "Body detected"
              : "Keep your whole body in view for calibration."}
          </Body>
          {result.audioCue ? <Body>{result.audioCue}</Body> : null}
          {result.detectedErrors.length ? <Body>{result.detectedErrors.join(" · ")}</Body> : null}
          {!capture ? (
            <>
              <Action
                title="Record camera result"
                disabled={disabled || pending}
                onPress={() => {
                  void record(onSave);
                }}
              />
              <Action
                title="Keep camera result as draft"
                variant="secondary"
                disabled={disabled || pending}
                onPress={() => {
                  void record(onKeep);
                }}
              />
            </>
          ) : null}
        </>
      ) : null}
      {savedValue > 0 ? (
        <Body>
          Kept on this device: {savedValue} {timed ? "seconds" : "reps"}. Not yet sent to the
          server.
        </Body>
      ) : null}
      {!capture ? (
        <Action
          title="Discard saved camera progress"
          variant="secondary"
          disabled={disabled || pending}
          onPress={() =>
            Alert.alert(
              "Discard camera progress?",
              "This removes the unsent camera result for this set.",
              [
                { text: "Keep it", style: "cancel" },
                {
                  text: "Discard",
                  style: "destructive",
                  onPress: () => {
                    void discard();
                  },
                },
              ],
            )
          }
        />
      ) : null}
      <Body>
        Confirmed movements are kept as you train. Reopen this set to resume after an interruption.
        A partial rep and time spent away are not counted.
      </Body>
    </>
  );
}
