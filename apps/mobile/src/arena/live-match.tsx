import { create } from "@bufbuild/protobuf";
import type { SoloMatchView } from "@fitai/contracts/contracts/core/solo_match/v1/message/match_message_pb";
import {
  ParticipantStreamStatus,
  SoloChallengeType,
  StreamSoloMatchTrackingRequestSchema,
  type StreamSoloMatchTrackingRequest,
  type StreamSoloMatchTrackingResponse,
} from "@fitai/contracts/contracts/core/workout_execution/v1/message/workout_execution_messages_pb";
import { useFocusEffect } from "expo-router";
import { useCallback, useRef, useState } from "react";
import { Alert } from "react-native";

import { LatestStream } from "../api/latest-stream";
import { managedStream } from "../api/stream";
import { useAuth, useClients } from "../auth/provider";
import { CameraCapture, preparePose } from "../camera/capture";
import { FrameGate } from "../camera/frame-gate";
import type { PoseFrame } from "../camera/native-pose";
import { Action, Body, ErrorMessage, Loading } from "../ui/primitives";
import { ongoingMatch, ownedMatch } from "./model";
import { arenaPlan } from "./plan-store";

export function LiveMatch({ match, onResult }: { match: SoloMatchView; onResult: () => void }) {
  const clients = useClients();
  const { userId, accountSignal } = useAuth();
  const connection = useRef<
    | {
        controller: AbortController;
        input: LatestStream<StreamSoloMatchTrackingRequest>;
        gate: FrameGate;
        angle: string;
        lastFrame: number;
        epoch: number;
        origin: number;
      }
    | undefined
  >(undefined);
  const preparing = useRef(false);
  const lifetime = useRef<AbortController | undefined>(undefined);
  const [camera, setCamera] = useState<{ path: string; generation: number }>();
  const [pending, setPending] = useState(false);
  const [live, setLive] = useState<StreamSoloMatchTrackingResponse>();
  const [error, setError] = useState("");
  const [calibrated, setCalibrated] = useState(false);
  const stop = useCallback((message?: string) => {
    connection.current?.controller.abort();
    connection.current?.input.close();
    connection.current = undefined;
    setCamera(undefined);
    setCalibrated(false);
    if (message) setError(message);
  }, []);
  useFocusEffect(
    useCallback(() => {
      const controller = new AbortController();
      lifetime.current = controller;
      return () => {
        controller.abort();
        lifetime.current = undefined;
        stop();
      };
    }, [stop]),
  );

  async function connect() {
    if (!userId || !accountSignal || preparing.current || !lifetime.current || connection.current)
      return;
    preparing.current = true;
    setPending(true);
    setError("");
    setLive(undefined);
    const scope = lifetime.current;
    const controller = new AbortController();
    const cancel = () => {
      controller.abort();
      if (connection.current?.controller === controller) connection.current.input.close();
    };
    accountSignal.addEventListener("abort", cancel, { once: true });
    scope.signal.addEventListener("abort", cancel, { once: true });
    try {
      const current = ownedMatch(
        (await clients.arena.getMatch({ matchId: match.matchId }, { signal: controller.signal }))
          .match,
        userId,
      );
      if (!ongoingMatch(current)) {
        onResult();
        return;
      }
      const [path, spec] = await Promise.all([
        preparePose(),
        clients.workouts.getMotionSpecification(
          { exerciseId: current.exerciseId, coachPersonality: "default" },
          { signal: controller.signal },
        ),
      ]);
      const planId = await arenaPlan(
        clients,
        userId,
        current.matchId,
        current.exerciseId,
        controller.signal,
      );
      if (controller.signal.aborted) return;
      const angle = spec.recommendedCameraAngle || "side";
      const input = new LatestStream(
        create(StreamSoloMatchTrackingRequestSchema, {
          payload: {
            case: "config",
            value: {
              matchId: current.matchId,
              planId,
              exerciseId: current.exerciseId,
              challengeType:
                current.challengeType === "DURATION"
                  ? SoloChallengeType.DURATION
                  : SoloChallengeType.REPS,
              cameraAngle: angle,
            },
          },
        }),
      );
      const lease = {
        controller,
        input,
        gate: new FrameGate(),
        angle,
        lastFrame: -Infinity,
        epoch: Date.now(),
        origin: performance.now(),
      };
      connection.current = lease;
      setCamera({ path, generation: Date.now() });
      setPending(false);
      for await (const response of managedStream(
        (signal) => clients.workouts.streamSoloMatchTracking(input, { signal }),
        controller.signal,
      )) {
        if (controller.signal.aborted || connection.current !== lease) return;
        setLive(response);
        if (response.matchEnded) {
          stop();
          onResult();
          return;
        }
      }
      if (!controller.signal.aborted) {
        stop("The stream closed. Check the match result before reconnecting.");
        onResult();
      }
    } catch (cause) {
      if (!controller.signal.aborted) {
        stop(cause instanceof Error ? cause.message : "Could not connect to Arena.");
        onResult();
      }
    } finally {
      accountSignal.removeEventListener("abort", cancel);
      scope.signal.removeEventListener("abort", cancel);
      cancel();
      preparing.current = false;
      if (!scope.signal.aborted) setPending(false);
    }
  }
  function frame(value: PoseFrame) {
    const lease = connection.current;
    if (!lease || lease.controller.signal.aborted || value.timestampMs - lease.lastFrame < 66)
      return;
    lease.lastFrame = value.timestampMs;
    const ready = lease.gate.accept(value);
    setCalibrated(ready);
    if (live?.isCompleted || live?.myStatus === ParticipantStreamStatus.SPECTATING) return;
    const now = lease.epoch + (performance.now() - lease.origin);
    lease.input.offer(
      create(StreamSoloMatchTrackingRequestSchema, {
        payload: {
          case: "frame",
          value: {
            cameraAngle: lease.angle,
            timestamp: {
              seconds: BigInt(Math.floor(now / 1000)),
              nanos: Math.floor(now % 1000) * 1000000,
            },
            landmarks: ready
              ? value.keypoints.map((point, index) => ({
                  landmarkIndex: index,
                  x: point.x,
                  y: point.y,
                  z: 0,
                  visibility: point.score,
                  presence: point.score,
                }))
              : [],
          },
        },
      }),
    );
  }
  function submit(kind: "submit" | "abort") {
    connection.current?.input.endWith(
      create(StreamSoloMatchTrackingRequestSchema, {
        payload:
          kind === "submit"
            ? { case: "submit", value: {} }
            : { case: "abort", value: { reason: "USER_FORFEITED" } },
      }),
    );
  }
  return (
    <>
      {error ? <ErrorMessage>{error}</ErrorMessage> : null}
      {pending ? <Loading label="Preparing camera and checking your workout…" /> : null}
      {camera ? (
        <CameraCapture
          key={camera.generation}
          modelPath={camera.path}
          onFrame={frame}
          onStop={stop}
        />
      ) : (
        <Action
          title="Connect camera / resume match"
          disabled={pending}
          onPress={() => {
            void connect();
          }}
        />
      )}
      {camera ? (
        <Body>
          {calibrated
            ? "Body detected. Follow the exercise instructions."
            : "Calibration: keep shoulders, hips and ankles visible for 2 seconds."}
        </Body>
      ) : null}
      {live ? (
        <>
          <Body>
            You: {live.myConfirmedValue} · Opponent: {live.opponentValue}{" "}
            {match.challengeType === "DURATION" ? "seconds" : "reps"}
          </Body>
          <Body>
            Form: {Math.round(live.myFormScore)} · {ParticipantStreamStatus[live.myStatus]} ·{" "}
            {live.remainingCeilingSeconds}s remaining
          </Body>
          {live.detectedErrors.length ? <Body>{live.detectedErrors.join(" · ")}</Body> : null}
        </>
      ) : null}
      {camera ? (
        <>
          <Action
            title="Submit result"
            disabled={!live || live.isCompleted}
            onPress={() =>
              Alert.alert("Submit this result?", "The server will confirm your final score.", [
                { text: "Keep training", style: "cancel" },
                { text: "Submit", onPress: () => submit("submit") },
              ])
            }
          />
          <Action
            title="Forfeit match"
            variant="danger"
            onPress={() =>
              Alert.alert("Forfeit match?", "This will end your participation.", [
                { text: "Keep training", style: "cancel" },
                { text: "Forfeit", style: "destructive", onPress: () => submit("abort") },
              ])
            }
          />
          <Action
            title="Reconnect camera"
            variant="secondary"
            onPress={() => stop("Camera stopped. Reconnect to calibrate again.")}
          />
        </>
      ) : null}
    </>
  );
}
