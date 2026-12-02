import { create } from "@bufbuild/protobuf";
import {
  LogWorkoutSetRequestSchema,
  RepLogSchema,
  type LogWorkoutSetRequest,
} from "@fitai/contracts/contracts/core/workout_execution/v1/message/workout_execution_messages_pb";
import { EdgeRefereeSession, type EdgeFrameUpdate } from "@fitai/motion/edge-referee";
import { useFocusEffect } from "expo-router";
import { useCallback, useRef, useState } from "react";

import { useAuth, useClients } from "../auth/provider";
import { CameraCapture, preparePose } from "../camera/capture";
import { FrameGate } from "../camera/frame-gate";
import { loadMotionRule } from "../camera/motion-rule";
import type { PoseFrame } from "../camera/native-pose";
import { Action, Body, ErrorMessage, Loading } from "../ui/primitives";

export function TrackedSet({
  exerciseId,
  exerciseName,
  timed,
  disabled,
  buildRequest,
  onSave,
  onKeep,
}: {
  exerciseId: string;
  exerciseName: string;
  timed: boolean;
  disabled: boolean;
  buildRequest: (value: number) => LogWorkoutSetRequest;
  onSave: (request: LogWorkoutSetRequest) => Promise<void>;
  onKeep: (request: LogWorkoutSetRequest) => Promise<void>;
}) {
  const clients = useClients();
  const { accountSignal } = useAuth();
  const scope = useRef<AbortController | undefined>(undefined);
  const tracker = useRef<
    { referee: EdgeRefereeSession; gate: FrameGate; frames: number; valid: number } | undefined
  >(undefined);
  const busy = useRef(false);
  const [path, setPath] = useState("");
  const [pending, setPending] = useState(false);
  const [result, setResult] = useState<EdgeFrameUpdate>();
  const [error, setError] = useState("");
  const pause = useCallback((message?: string) => {
    setPath("");
    if (message) setError(message);
  }, []);
  useFocusEffect(
    useCallback(() => {
      const controller = new AbortController();
      scope.current = controller;
      return () => {
        controller.abort();
        scope.current = undefined;
        tracker.current = undefined;
      };
    }, []),
  );
  async function start() {
    if (busy.current || !scope.current || !accountSignal) return;
    const lifetime = scope.current;
    const controller = new AbortController();
    const cancel = () => controller.abort();
    accountSignal.addEventListener("abort", cancel, { once: true });
    lifetime.signal.addEventListener("abort", cancel, { once: true });
    busy.current = true;
    setPending(true);
    setError("");
    try {
      const [modelPath, rule] = await Promise.all([
        preparePose(),
        loadMotionRule(clients, exerciseId, exerciseName, controller.signal),
      ]);
      if (controller.signal.aborted) return;
      if ((rule.challengeType === "DURATION") !== timed)
        throw new Error(
          "The exercise rules do not match this workout's measurement. Use the manual recorder.",
        );
      tracker.current = {
        referee: new EdgeRefereeSession(rule, rule.recommendedCameraAngle),
        gate: new FrameGate(),
        frames: 0,
        valid: 0,
      };
      setResult(undefined);
      setPath(modelPath);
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
  function frame(value: PoseFrame) {
    const current = tracker.current;
    if (!current || disabled) return;
    current.frames++;
    const valid = current.gate.accept(value);
    if (valid) current.valid++;
    setResult(current.referee.processKeypoints(valid ? value.keypoints : [], value.timestampMs));
  }
  async function record(action: typeof onSave) {
    const current = tracker.current;
    if (!current || busy.current) return;
    busy.current = true;
    setError("");
    try {
      const telemetry = current.referee.buildSetTelemetry(
        current.valid / Math.max(1, current.frames),
      );
      if (
        !Number.isInteger(telemetry.countedReps) ||
        telemetry.countedReps < 1 ||
        !Number.isFinite(telemetry.formScore) ||
        (telemetry.formScore ?? -1) < 0 ||
        (telemetry.formScore ?? 101) > 100 ||
        telemetry.formScore === undefined ||
        telemetry.formScore === null ||
        telemetry.validFrameRatio < 0.5
      )
        throw new Error(
          "Not enough valid movement was tracked. Keep this result for review or record the set manually.",
        );
      const base = buildRequest(telemetry.countedReps);
      const request = create(LogWorkoutSetRequestSchema, {
        ...base,
        cameraAngle: current.referee.getRule().recommendedCameraAngle || "side",
        formScore: telemetry.formScore,
        reps: timed ? [] : telemetry.reps.map((rep) => create(RepLogSchema, rep)),
      });
      await action(request);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "This result could not be saved.");
    } finally {
      busy.current = false;
    }
  }
  return (
    <>
      {error ? <ErrorMessage>{error}</ErrorMessage> : null}
      {pending ? <Loading label="Loading camera and exercise rules…" /> : null}
      {path ? (
        <>
          <CameraCapture modelPath={path} onFrame={frame} onStop={pause} />
          <Action
            title="Finish camera tracking and review"
            variant="secondary"
            onPress={() => pause()}
          />
        </>
      ) : (
        <Action
          title={
            result ? "Start camera again (resets this tracked set)" : "Track this set with camera"
          }
          variant="secondary"
          disabled={disabled || pending}
          onPress={() => {
            void start();
          }}
        />
      )}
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
          {!path ? (
            <>
              <Action
                title="Record camera result"
                disabled={disabled}
                onPress={() => {
                  void record(onSave);
                }}
              />
              <Action
                title="Keep camera result as draft"
                variant="secondary"
                disabled={disabled}
                onPress={() => {
                  void record(onKeep);
                }}
              />
            </>
          ) : null}
        </>
      ) : null}
      <Body>
        Finish tracking and keep a draft before leaving this screen. Unsaved camera progress is held
        only while this screen is open.
      </Body>
    </>
  );
}
