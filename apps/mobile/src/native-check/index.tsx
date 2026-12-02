import type { MessageInitShape } from "@bufbuild/protobuf";
import { Code, ConnectError } from "@connectrpc/connect";
import { StreamSoloMatchTrackingRequestSchema } from "@fitai/contracts/contracts/core/workout_execution/v1/message/workout_execution_messages_pb";
import { useEffect, useState } from "react";
import { Text } from "react-native";

import { createMobileClients, createPublicAuthClient, type MobileClients } from "../api/clients";
import { managedStream } from "../api/stream";
import { AuthSession } from "../auth/auth-session";
import { secureTokenStore } from "../auth/session";
import { Body, Screen } from "../ui/primitives";
import { workoutDrafts } from "../workout/drafts";
import { manualSet } from "../workout/manual-session";

function check(condition: unknown, message: string): asserts condition {
  if (!condition) throw new Error(message);
}

function aborted(signal: AbortSignal) {
  if (signal.aborted) return Promise.resolve();
  return new Promise<void>((resolve) =>
    signal.addEventListener("abort", () => resolve(), { once: true }),
  );
}

async function duplex(clients: MobileClients, signal: AbortSignal) {
  const gate: { release?: () => void } = {};
  const firstReply = new Promise<void>((resolve) => {
    gate.release = resolve;
  });
  const values: string[] = [];
  for await (const result of managedStream((streamSignal) => {
    async function* input(): AsyncGenerator<
      MessageInitShape<typeof StreamSoloMatchTrackingRequestSchema>
    > {
      yield { payload: { case: "abort", value: { reason: "xin chào" } } };
      await Promise.race([firstReply, aborted(streamSignal)]);
      if (streamSignal.aborted) return;
      yield { payload: { case: "abort", value: { reason: "second" } } };
      await aborted(streamSignal);
    }
    return clients.workouts.streamSoloMatchTracking(input(), {
      signal: streamSignal,
      timeoutMs: 5_000,
    });
  }, signal)) {
    values.push(result.repPhase);
    gate.release?.();
    if (values.length === 2) break;
  }
  check(values.join("|") === "xin chào|second", "Bidi did not respond before input closed.");
}

async function earlyFailure(clients: MobileClients, signal: AbortSignal) {
  try {
    for await (const _ of managedStream((streamSignal) => {
      async function* input(): AsyncGenerator<
        MessageInitShape<typeof StreamSoloMatchTrackingRequestSchema>
      > {
        yield { payload: { case: "abort", value: { reason: "invalid" } } };
        await aborted(streamSignal);
      }
      return clients.workouts.streamSoloMatchTracking(input(), {
        signal: streamSignal,
        timeoutMs: 5_000,
      });
    }, signal)) {
      throw new Error("Rejected stream produced a message.");
    }
    throw new Error("Rejected stream closed without a status error.");
  } catch (error) {
    const failure = ConnectError.from(error);
    check(
      failure.code === Code.FailedPrecondition && failure.rawMessage.includes("form không hợp lệ"),
      `Early gRPC status/UTF-8 was lost: ${failure.code} ${failure.rawMessage}`,
    );
  }
}

async function run(signal: AbortSignal, progress: (message: string) => void) {
  const origin = process.env.EXPO_PUBLIC_RPC_URL ?? "";
  check(
    new URL(origin).hostname === "10.0.2.2",
    "Native checks require the local emulator fixture.",
  );
  const api = createPublicAuthClient(origin);
  const createSession = () =>
    new AuthSession({
      api,
      store: secureTokenStore,
      onSessionChange: () => undefined,
      clearLocalData: workoutDrafts.clearUser,
    });
  const first = createSession();
  const restored = createSession();
  const cancel = () => {
    first.suspend();
    restored.suspend();
  };
  signal.addEventListener("abort", cancel, { once: true });
  try {
    progress("TLS + native gRPC sign in");
    await first.signIn("mobile-fixture@example.invalid", "native-grpc-fixture");
    check(first.getSnapshot().status === "signed-in", "Native sign in failed.");
    const clients = createMobileClients(origin, first.getAccessToken, first.getSignal);
    progress("Bearer metadata + UTF-8");
    const exercises = await clients.exercises.searchExercises({}, { signal });
    check(
      exercises.exercises[0]?.name === "Squat · tập chậm",
      "Unary UTF-8 or bearer metadata failed.",
    );
    progress("Bidi + cancellation across 80 streams");
    for (let index = 0; index < 80; index++) await duplex(clients, signal);
    await earlyFailure(clients, signal);
    progress("Native SQLite + SecureStore restore");
    const userId = first.getSnapshot().userId;
    check(userId, "Session has no account scope.");
    const request = manualSet({
      sessionId: "native-draft",
      exerciseId: "fixture-squat",
      setNumber: 1,
      targetReps: 10,
      actualReps: 8,
      weight: 0,
      rpe: 7,
    });
    await workoutDrafts.write(
      userId,
      { request, expectedVersion: 0n, state: "draft" },
      first.getSignal(),
    );
    first.suspend();
    await restored.restore();
    check(
      restored.getSnapshot().userId === userId,
      "SecureStore refresh did not restore the account.",
    );
    const draft = await workoutDrafts.read(userId, "native-draft", restored.getSignal());
    check(
      draft?.request.actualReps === 8 && draft.expectedVersion === 0n,
      "Native SQLite lost the draft.",
    );
    progress("Authenticated logout + local cleanup");
    await restored.logOut();
    check((await secureTokenStore.read()) === null, "SecureStore was not cleared.");
    check(
      (await workoutDrafts.read(userId, "native-draft", signal)) === undefined,
      "User drafts were not cleared.",
    );
  } finally {
    signal.removeEventListener("abort", cancel);
    cancel();
  }
}

export default function NativeCheckScreen() {
  const [result, setResult] = useState({ state: "running", message: "Starting native checks…" });
  useEffect(() => {
    const controller = new AbortController();
    void run(controller.signal, (message) => {
      if (!controller.signal.aborted) setResult({ state: "running", message });
    }).then(
      () => {
        if (!controller.signal.aborted)
          setResult({
            state: "pass",
            message: "Native TLS/gRPC, bidi, cancellation, SecureStore and SQLite passed.",
          });
      },
      (error: unknown) => {
        if (!controller.signal.aborted)
          setResult({
            state: "fail",
            message: error instanceof Error ? error.message : "Native checks failed.",
          });
      },
    );
    return () => controller.abort();
  }, []);
  return (
    <Screen title="Native transport check">
      <Text accessibilityLabel={`native-smoke-${result.state}`}>{result.state.toUpperCase()}</Text>
      <Body>{result.message}</Body>
      <Body>
        Local transport fixture only. This does not verify the production backend or physical-device
        performance.
      </Body>
    </Screen>
  );
}
