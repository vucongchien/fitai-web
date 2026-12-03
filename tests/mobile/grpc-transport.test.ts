// @vitest-environment node
import { create, fromBinary, toBinary } from "@bufbuild/protobuf";
import { createClient, Code, ConnectError } from "@connectrpc/connect";
import { describe, expect, it } from "vitest";

import {
  createNativeGrpcTransport,
  type GrpcBridge,
  type GrpcEvent,
} from "../../apps/mobile/src/api/grpc-transport";
import { managedStream } from "../../apps/mobile/src/api/stream";
import { StreamSoloMatchTrackingResponseSchema } from "../../src/shared/api/gen/contracts/core/workout_execution/v1/message/workout_execution_messages_pb";
import { WorkoutExecutionService } from "../../src/shared/api/gen/contracts/core/workout_execution/v1/service/workout_execution_service_pb";
import {
  LoginRequestSchema,
  LoginResponseSchema,
} from "../../src/shared/api/gen/contracts/generic/auth/v1/message/auth_messages_pb";
import { AuthService } from "../../src/shared/api/gen/contracts/generic/auth/v1/service/auth_service_pb";

class TestBridge implements GrpcBridge {
  opens: Parameters<GrpcBridge["open"]>[] = [];
  writes: Uint8Array[] = [];
  cancellations: string[] = [];
  events: GrpcEvent[] = [];
  reader?: (event: GrpcEvent) => void;
  onWrite?: () => void;
  onFinish?: () => void;

  async open(...args: Parameters<GrpcBridge["open"]>) {
    this.opens.push(args);
    this.emit({ kind: "headers", metadata: { "x-request-id": "request-1" } });
  }
  async write(_id: string, bytes: Uint8Array) {
    this.writes.push(bytes);
    this.onWrite?.();
  }
  async finish() {
    this.onFinish?.();
  }
  async cancel(id: string) {
    this.cancellations.push(id);
    this.close(Code.Canceled);
  }
  read() {
    const event = this.events.shift();
    if (event) return Promise.resolve(event);
    return new Promise<GrpcEvent>((resolve) => {
      this.reader = resolve;
    });
  }
  emit(event: GrpcEvent) {
    if (this.reader) {
      const resolve = this.reader;
      this.reader = undefined;
      resolve(event);
    } else this.events.push(event);
  }
  close(code = 0, message = "") {
    this.emit({ kind: "close", code, message, metadata: { "x-result": "done" } });
  }
}

function setup(bridge = new TestBridge()) {
  const transport = createNativeGrpcTransport({
    bridge,
    baseUrl: "https://rpc.example.test",
    getAccessToken: () => "access-token",
  });
  return {
    bridge,
    auth: createClient(AuthService, transport),
    workouts: createClient(WorkoutExecutionService, transport),
  };
}

describe("native gRPC transport", () => {
  it("cancels immediately while shared token refresh is pending", async () => {
    const bridge = new TestBridge();
    const refresh = Promise.withResolvers<string>();
    const controller = new AbortController();
    const auth = createClient(
      AuthService,
      createNativeGrpcTransport({
        bridge,
        baseUrl: "https://rpc.example.test",
        getAccessToken: () => refresh.promise,
      }),
    );
    const result = auth.login({}, { signal: controller.signal });
    controller.abort();
    await expect(result).rejects.toMatchObject({ code: Code.Canceled });
    refresh.resolve("late-token");
    await Promise.resolve();
    expect(bridge.opens).toHaveLength(0);
  });

  it("cancels calls belonging to an old account", async () => {
    const bridge = new TestBridge();
    const account = new AbortController();
    bridge.onWrite = () => account.abort();
    const auth = createClient(
      AuthService,
      createNativeGrpcTransport({
        bridge,
        baseUrl: "https://rpc.example.test",
        getSessionSignal: () => account.signal,
      }),
    );
    await expect(auth.login({})).rejects.toMatchObject({ code: Code.Canceled });
    expect(bridge.cancellations.length).toBeGreaterThan(0);
  });

  it("keeps terminal metadata when native close rejects an outstanding write", async () => {
    const { bridge, auth } = setup();
    bridge.onWrite = () => {
      bridge.close(Code.FailedPrecondition, "form invalid");
      throw Object.assign(new Error("write closed"), { code: "ERR_GRPC_STATUS_9" });
    };
    const result = await auth.login({}).catch((error: unknown) => ConnectError.from(error));
    expect(result).toBeInstanceOf(ConnectError);
    if (!(result instanceof ConnectError)) throw new Error("Expected an RPC error");
    expect(result.code).toBe(Code.FailedPrecondition);
    expect(result.rawMessage).toBe("form invalid");
    expect(result.metadata.get("x-result")).toBe("done");
  });

  it("preserves binary UTF-8 payload, metadata and unary deadline", async () => {
    const { bridge, auth } = setup();
    bridge.onWrite = () => {
      bridge.emit({
        kind: "message",
        bytes: toBinary(
          LoginResponseSchema,
          create(LoginResponseSchema, { accessToken: "new-token" }),
        ),
      });
      bridge.close();
    };
    const trailer = new Headers();
    const result = await auth.login(
      { identifier: "người-tập@example.test", password: "example" },
      {
        headers: { "x-client": "android" },
        onTrailer: (headers) => headers.forEach((value, key) => trailer.set(key, value)),
      },
    );
    expect(result.accessToken).toBe("new-token");
    expect(fromBinary(LoginRequestSchema, bridge.writes[0]).identifier).toBe(
      "người-tập@example.test",
    );
    expect(bridge.opens[0].slice(1)).toEqual([
      "https://rpc.example.test",
      "contracts.generic.auth.v1.service.AuthService/Login",
      "unary",
      { authorization: "Bearer access-token", "x-client": "android" },
      15_000,
    ]);
    expect(trailer.get("x-result")).toBe("done");
  });

  it("does not open an already canceled request", async () => {
    const { bridge, auth } = setup();
    const controller = new AbortController();
    controller.abort();
    await expect(auth.login({}, { signal: controller.signal })).rejects.toMatchObject({
      code: Code.Canceled,
    });
    expect(bridge.opens).toHaveLength(0);
  });

  it("cancels an in-flight request", async () => {
    const { bridge, auth } = setup();
    const controller = new AbortController();
    bridge.onWrite = () => controller.abort();
    await expect(auth.login({}, { signal: controller.signal })).rejects.toMatchObject({
      code: Code.Canceled,
    });
    expect(bridge.cancellations.length).toBeGreaterThan(0);
  });

  it("returns gRPC errors and never replays a mutation", async () => {
    const { bridge, auth } = setup();
    bridge.onWrite = () => bridge.close(Code.Unavailable, "upstream unavailable");
    await expect(auth.login({})).rejects.toMatchObject({
      code: Code.Unavailable,
      rawMessage: "upstream unavailable",
    });
    expect(bridge.opens).toHaveLength(1);
    expect(bridge.writes).toHaveLength(1);
  });

  it("rejects missing and extra unary messages", async () => {
    const { bridge, auth } = setup();
    bridge.onWrite = () => bridge.close();
    await expect(auth.login({})).rejects.toMatchObject({ code: Code.Internal });
    bridge.onWrite = () => {
      const bytes = toBinary(LoginResponseSchema, create(LoginResponseSchema));
      bridge.emit({ kind: "message", bytes });
      bridge.emit({ kind: "message", bytes });
      bridge.close();
    };
    await expect(auth.login({})).rejects.toMatchObject({ code: Code.Internal });
  });

  it("supports bidi messages and does not apply the unary deadline", async () => {
    const { bridge, workouts } = setup();
    bridge.onWrite = () =>
      bridge.emit({
        kind: "message",
        bytes: toBinary(
          StreamSoloMatchTrackingResponseSchema,
          create(StreamSoloMatchTrackingResponseSchema, { myConfirmedValue: bridge.writes.length }),
        ),
      });
    bridge.onFinish = () => bridge.close();
    const input = (async function* () {
      yield { payload: { case: "config" as const, value: { matchId: "match-1" } } };
      yield { payload: { case: "submit" as const, value: {} } };
    })();
    const values = [];
    for await (const response of workouts.streamSoloMatchTracking(input))
      values.push(response.myConfirmedValue);
    expect(values).toEqual([1, 2]);
    expect(bridge.opens[0][3]).toBe("bidi_streaming");
    expect(bridge.opens[0][5]).toBe(0);
  });

  it("cancels when a stream consumer returns early", async () => {
    const { bridge, workouts } = setup();
    bridge.onWrite = () =>
      bridge.emit({
        kind: "message",
        bytes: toBinary(
          StreamSoloMatchTrackingResponseSchema,
          create(StreamSoloMatchTrackingResponseSchema),
        ),
      });
    const input = (async function* () {
      yield { payload: { case: "submit" as const, value: {} } };
    })();
    const output = managedStream((signal) => workouts.streamSoloMatchTracking(input, { signal }));
    await output.next();
    await output.return?.();
    expect(bridge.cancellations.length).toBeGreaterThan(0);
  });

  it("preserves an early streaming status through the managed iterator", async () => {
    const { bridge, workouts } = setup();
    bridge.onWrite = () => bridge.close(Code.FailedPrecondition, "form không hợp lệ");
    const input = (async function* () {
      yield { payload: { case: "submit" as const, value: {} } };
    })();
    const output = managedStream((signal) => workouts.streamSoloMatchTracking(input, { signal }));
    await expect(output.next()).rejects.toMatchObject({
      code: Code.FailedPrecondition,
      rawMessage: "form không hợp lệ",
    });
  });

  it("propagates a request producer failure", async () => {
    const { bridge, workouts } = setup();
    const input = (async function* () {
      yield { payload: { case: "submit" as const, value: {} } };
      throw new ConnectError("producer failed", Code.InvalidArgument);
    })();
    const output = workouts.streamSoloMatchTracking(input)[Symbol.asyncIterator]();
    await expect(output.next()).rejects.toMatchObject({ code: Code.InvalidArgument });
    expect(bridge.cancellations.length).toBeGreaterThan(0);
  });
});
