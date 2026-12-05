import { create, fromBinary, toBinary } from "@bufbuild/protobuf";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { SoloRefereeClient } from "@/features/solo-match/domain/solo-referee-client";
import {
  ParticipantStreamStatus,
  SoloChallengeType,
  StreamSoloMatchTrackingRequestSchema,
  StreamSoloMatchTrackingResponseSchema,
} from "@/shared/api/gen/contracts/core/workout_execution/v1/message/workout_execution_messages_pb";
import type { StreamSoloMatchTrackingResponse } from "@/shared/api/gen/contracts/core/workout_execution/v1/message/workout_execution_messages_pb";

class FakeWebSocket {
  static OPEN = 1;
  static CLOSED = 3;
  static instances: FakeWebSocket[] = [];
  static failNext = false;

  binaryType = "blob";
  readyState = FakeWebSocket.OPEN;
  sentPayloads: Uint8Array[] = [];
  url: string;

  onopen: (() => void) | null = null;
  onmessage: ((evt: { data: ArrayBuffer }) => void) | null = null;
  onerror: ((evt: unknown) => void) | null = null;
  onclose: (() => void) | null = null;

  constructor(url: string) {
    this.url = url;
    FakeWebSocket.instances.push(this);
    const fail = FakeWebSocket.failNext;
    FakeWebSocket.failNext = false;
    queueMicrotask(() => {
      if (fail) {
        this.onerror?.({});
        this.simulateUnexpectedDrop();
        return;
      }
      if (this.readyState === FakeWebSocket.OPEN) {
        this.onopen?.();
      }
    });
  }

  send(data: Uint8Array): void {
    this.sentPayloads.push(new Uint8Array(data));
  }

  close(): void {
    this.readyState = FakeWebSocket.CLOSED;
  }

  simulateServerMessage(bytes: Uint8Array): void {
    const copy = new Uint8Array(bytes.byteLength);
    copy.set(bytes);
    this.onmessage?.({ data: copy.buffer });
  }

  simulateUnexpectedDrop(): void {
    this.readyState = FakeWebSocket.CLOSED;
    this.onclose?.();
  }
}

describe(SoloRefereeClient, () => {
  const originalWebSocket = globalThis.WebSocket;
  const originalFetch = globalThis.fetch;

  beforeEach(() => {
    FakeWebSocket.instances = [];
    FakeWebSocket.failNext = false;
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    (globalThis as any).WebSocket = FakeWebSocket;
    globalThis.fetch = vi.fn().mockResolvedValue({
      json: async () => ({
        certHashBase64: "",
        soloFallbackPath: "/api/v1/execution/solo-stream",
        soloUrl: "https://localhost:8443/api/v1/execution/solo-wt",
        token: "jwt-solo-token",
        url: "https://localhost:8443/api/v1/execution/wt",
      }),
      ok: true,
      status: 200,
    });
  });

  afterEach(() => {
    vi.useRealTimers();
    globalThis.WebSocket = originalWebSocket;
    globalThis.fetch = originalFetch;
  });

  it("reports an unsent submission when the transport has disconnected", async () => {
    const client = new SoloRefereeClient();
    await client.connect({
      exerciseId: "plank",
      matchId: "disconnected-submit",
      onResponse: vi.fn(),
      reconnectDelaysMs: [],
    });
    FakeWebSocket.instances[0]?.simulateUnexpectedDrop();

    await expect(client.submit()).resolves.toBe(false);
    client.close();
  });

  it("uses one retry when the first handshake emits both error and close", async () => {
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
    FakeWebSocket.failNext = true;
    const client = new SoloRefereeClient();
    const reconnect = vi.fn();
    const close = vi.fn();

    await expect(
      client.connect({
        exerciseId: "ex-squat",
        matchId: "initial-failure",
        onClose: close,
        onReconnecting: reconnect,
        onResponse: vi.fn(),
        reconnectDelaysMs: [10],
      }),
    ).rejects.toThrow("Solo WebSocket connection error");

    await vi.advanceTimersByTimeAsync(10);
    expect(reconnect).toHaveBeenCalledExactlyOnceWith(1);
    expect(close).not.toHaveBeenCalled();
    expect(FakeWebSocket.instances).toHaveLength(2);
    expect(FakeWebSocket.instances[1]?.sentPayloads).toHaveLength(1);
    client.close();
  });

  it("ignores late close and response callbacks from the replaced socket", async () => {
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
    const client = new SoloRefereeClient();
    const onResponse = vi.fn();
    await client.connect({
      exerciseId: "ex-squat",
      matchId: "replace-socket",
      onResponse,
      reconnectDelaysMs: [10],
    });
    const oldSocket = FakeWebSocket.instances[0]!;
    const close = oldSocket.onclose;
    const message = oldSocket.onmessage;
    oldSocket.simulateUnexpectedDrop();
    await vi.advanceTimersByTimeAsync(10);

    close?.();
    message?.({ data: new ArrayBuffer(0) });

    expect(client.isConnected).toBe(true);
    expect(onResponse).not.toHaveBeenCalled();
    client.close();
  });

  it("sends SoloTrackingConfig on connect and exchanges binary frame, submit, and abort payloads", async () => {
    const receivedResponses: StreamSoloMatchTrackingResponse[] = [];
    const client = new SoloRefereeClient();

    await client.connect({
      cameraAngle: "side",
      challengeType: SoloChallengeType.REPS,
      exerciseId: "ex-pushup",
      matchId: "match-101",
      onResponse: (resp) => receivedResponses.push(resp),
      timeCeilingSeconds: 300,
    });

    expect(FakeWebSocket.instances).toHaveLength(1);
    const ws = FakeWebSocket.instances[0]!;
    expect(ws.url).toContain("/api/v1/execution/solo-stream");
    expect(ws.url).toContain("token=jwt-solo-token");

    // 1. Verify initial config message was sent immediately
    expect(ws.sentPayloads).toHaveLength(1);
    const initMsg = fromBinary(StreamSoloMatchTrackingRequestSchema, ws.sentPayloads[0]!);
    expect(initMsg.payload.case).toBe("config");
    if (initMsg.payload.case === "config") {
      expect(initMsg.payload.value.matchId).toBe("match-101");
      expect(initMsg.payload.value.exerciseId).toBe("ex-pushup");
      expect(initMsg.payload.value.challengeType).toBe(SoloChallengeType.REPS);
      expect(initMsg.payload.value.timeCeilingSeconds).toBe(300);
    }

    // 2. Send a pose frame
    await client.sendFrame([
      { score: 0.95, x: 0.42, y: 0.51 },
      { score: 0.88, x: 0.45, y: 0.62 },
    ]);
    expect(ws.sentPayloads).toHaveLength(2);
    const frameMsg = fromBinary(StreamSoloMatchTrackingRequestSchema, ws.sentPayloads[1]!);
    expect(frameMsg.payload.case).toBe("frame");
    if (frameMsg.payload.case === "frame") {
      expect(frameMsg.payload.value.landmarks).toHaveLength(2);
    }

    // 3. Simulate server response with live duel telemetry
    const serverResp = toBinary(
      StreamSoloMatchTrackingResponseSchema,
      create(StreamSoloMatchTrackingResponseSchema, {
        currentAngle: 88,
        detectedErrors: ["ERR_PUSHUP_SHALLOW"],
        isCompleted: false,
        isValidForm: true,
        matchEnded: false,
        myConfirmedValue: 12,
        myFormScore: 96,
        myStatus: ParticipantStreamStatus.ACTIVE,
        opponentFormScore: 91,
        opponentStatus: ParticipantStreamStatus.ACTIVE,
        opponentValue: 10,
        personDetected: true,
        remainingCeilingSeconds: 245,
        repPhase: "active",
      }),
    );
    ws.simulateServerMessage(serverResp);

    expect(receivedResponses).toHaveLength(1);
    expect(receivedResponses[0]?.myConfirmedValue).toBe(12);
    expect(receivedResponses[0]?.opponentValue).toBe(10);
    expect(receivedResponses[0]?.remainingCeilingSeconds).toBe(245);

    // 4. Send submit signal
    await expect(client.submit()).resolves.toBe(true);
    const submitMsg = fromBinary(StreamSoloMatchTrackingRequestSchema, ws.sentPayloads[2]!);
    expect(submitMsg.payload.case).toBe("submit");

    // 5. Send abort signal
    await expect(client.abort("USER_FORFEITED")).resolves.toBe(true);
    const abortMsg = fromBinary(StreamSoloMatchTrackingRequestSchema, ws.sentPayloads[3]!);
    expect(abortMsg.payload.case).toBe("abort");
    if (abortMsg.payload.case === "abort") {
      expect(abortMsg.payload.value.reason).toBe("USER_FORFEITED");
    }

    client.close();
  });

  it("automatically reconnects within the grace window when socket drops before matchEnded", async () => {
    const reconnectAttempts: number[] = [];
    const client = new SoloRefereeClient();

    await client.connect({
      exerciseId: "ex-squat",
      matchId: "match-reconnect-1",
      onReconnecting: (attempt) => reconnectAttempts.push(attempt),
      onResponse: () => {},
      reconnectDelaysMs: [15, 30],
    });

    expect(FakeWebSocket.instances).toHaveLength(1);
    FakeWebSocket.instances[0]!.simulateUnexpectedDrop();

    expect(reconnectAttempts).toEqual([1]);

    await new Promise((resolve) => setTimeout(resolve, 40));

    expect(FakeWebSocket.instances.length).toBeGreaterThanOrEqual(2);
    const reconnectedWs = FakeWebSocket.instances[1]!;
    expect(reconnectedWs.sentPayloads).toHaveLength(1);
    const reInit = fromBinary(StreamSoloMatchTrackingRequestSchema, reconnectedWs.sentPayloads[0]!);
    expect(reInit.payload.case).toBe("config");

    // Now simulate matchEnded = true, after which dropping does not reconnect
    reconnectedWs.simulateServerMessage(
      toBinary(
        StreamSoloMatchTrackingResponseSchema,
        create(StreamSoloMatchTrackingResponseSchema, {
          matchEnded: true,
          myConfirmedValue: 25,
          myStatus: ParticipantStreamStatus.COMPLETED,
          opponentStatus: ParticipantStreamStatus.COMPLETED,
          opponentValue: 20,
        }),
      ),
    );

    const countBeforeFinalClose = FakeWebSocket.instances.length;
    reconnectedWs.simulateUnexpectedDrop();
    await new Promise((resolve) => setTimeout(resolve, 35));
    expect(FakeWebSocket.instances).toHaveLength(countBeforeFinalClose);

    client.close();
  });

  it("schedules auto-reconnect when initial connect fails and invokes onConnected on retry", async () => {
    let attempts = 0;
    class FlakyFirstWebSocket extends FakeWebSocket {
      constructor(url: string) {
        super(url);
        attempts += 1;
        if (attempts === 1) {
          this.readyState = FakeWebSocket.CLOSED;
          queueMicrotask(() => {
            this.onerror?.(new Error("initial handshake failed"));
          });
        }
      }
    }
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    (globalThis as any).WebSocket = FlakyFirstWebSocket;

    const reconnectAttempts: number[] = [];
    const connectedTransports: string[] = [];
    const client = new SoloRefereeClient();

    await expect(
      client.connect({
        exerciseId: "squat",
        matchId: "match-flaky-init",
        onConnected: (t) => connectedTransports.push(t),
        onReconnecting: (a) => reconnectAttempts.push(a),
        onResponse: () => {},
        reconnectDelaysMs: [15, 30],
      }),
    ).rejects.toThrow();

    expect(reconnectAttempts).toEqual([1]);

    await new Promise((resolve) => setTimeout(resolve, 40));

    expect(connectedTransports).toEqual(["websocket"]);
    expect(client.isConnected).toBe(true);
    client.close();
  });

  it("strips WebTransport port 8443 when falling back to WebSocket on remote hosts", async () => {
    globalThis.fetch = vi.fn().mockResolvedValue({
      json: async () => ({
        certHashBase64: "",
        soloFallbackPath: "/api/v1/execution/solo-stream",
        soloUrl: "https://api.fitai.dev:8443/api/v1/execution/solo-wt",
        token: "remote-jwt",
      }),
      ok: true,
      status: 200,
    });

    const client = new SoloRefereeClient();
    await client.connect({
      exerciseId: "push_up",
      matchId: "match-remote-ws",
      onResponse: () => {},
    });

    const ws = FakeWebSocket.instances[0]!;
    expect(ws.url).toContain("://api.fitai.dev/api/v1/execution/solo-stream");
    expect(ws.url).not.toContain(":8443");
    expect(ws.url).toContain("token=remote-jwt");
    client.close();
  });

  it("uses wsBaseUrl returned by /api/execution/wt-config (e.g. ws://localhost:8000)", async () => {
    globalThis.fetch = vi.fn().mockResolvedValue({
      json: async () => ({
        certHashBase64: "",
        soloFallbackPath: "/api/v1/execution/solo-stream",
        soloUrl: "https://localhost:8443/api/v1/execution/solo-wt",
        token: "local-jwt",
        wsBaseUrl: "ws://localhost:8000",
      }),
      ok: true,
      status: 200,
    });

    const client = new SoloRefereeClient();
    await client.connect({
      exerciseId: "squat",
      matchId: "match-local-8000",
      onResponse: () => {},
    });

    const ws = FakeWebSocket.instances[0]!;
    expect(ws.url).toBe("ws://localhost:8000/api/v1/execution/solo-stream?token=local-jwt");
    client.close();
  });

  it("reconnects over WebSocket without retrying WebTransport once its handshake has failed", async () => {
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
    const transports: string[] = [];
    class UnreachableWebTransport {
      ready = new Promise<void>(() => {});
      closed = new Promise<void>(() => {});
      constructor(url: string) {
        transports.push(url);
      }
      close() {}
    }
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    (window as any).WebTransport = UnreachableWebTransport;

    try {
      const client = new SoloRefereeClient();
      const connected: string[] = [];
      const connecting = client.connect({
        exerciseId: "squat",
        matchId: "match-udp-blocked",
        onConnected: (transport) => connected.push(transport),
        onResponse: () => {},
        reconnectDelaysMs: [10],
      });
      await vi.advanceTimersByTimeAsync(3000);
      await connecting;

      expect(connected).toEqual(["websocket"]);
      FakeWebSocket.instances[0]!.simulateUnexpectedDrop();
      await vi.advanceTimersByTimeAsync(10);

      expect(connected).toEqual(["websocket", "websocket"]);
      expect(transports).toHaveLength(1);
      client.close();
    } finally {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      delete (window as any).WebTransport;
    }
  });

  it("prefers WebTransport (UDP/HTTP3) first and does not open WebSocket when WebTransport succeeds", async () => {
    const writtenChunks: Uint8Array[] = [];
    let closedCount = 0;

    class FakeWebTransport {
      ready = Promise.resolve();
      url: string;
      constructor(url: string) {
        this.url = url;
      }
      async createBidirectionalStream() {
        return {
          readable: {
            getReader: () => ({
              read: () => new Promise<{ done: true; value: undefined }>(() => {}),
            }),
          },
          writable: {
            getWriter: () => ({
              close: () => {},
              write: async (chunk: Uint8Array) => {
                writtenChunks.push(chunk);
              },
            }),
          },
        };
      }
      close() {
        closedCount += 1;
      }
    }

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const origWT = (window as any).WebTransport;
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    (window as any).WebTransport = FakeWebTransport;

    try {
      const client = new SoloRefereeClient();
      await client.connect({
        exerciseId: "squat",
        matchId: "match-wt-first",
        onResponse: () => {},
      });

      expect(client.kind).toBe("webtransport");
      expect(FakeWebSocket.instances).toHaveLength(0);
      expect(writtenChunks.length).toBe(1);
      expect(closedCount).toBe(0);
      client.close();
    } finally {
      if (origWT === undefined) {
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        delete (window as any).WebTransport;
      } else {
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        (window as any).WebTransport = origWT;
      }
    }
  });
});
