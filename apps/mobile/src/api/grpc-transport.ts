import {
  create,
  fromBinary,
  toBinary,
  type DescMessage,
  type DescMethodUnary,
  type DescMethodStreaming,
  type MessageInitShape,
  type MessageShape,
} from "@bufbuild/protobuf";
import { Code, ConnectError, type Transport } from "@connectrpc/connect";

import { LatestStream } from "./latest-stream";

export type GrpcEvent =
  | { kind: "headers"; metadata: Record<string, string> }
  | { kind: "message"; bytes: Uint8Array }
  | { kind: "close"; code: number; message: string; metadata: Record<string, string> };

export interface GrpcBridge {
  open(
    id: string,
    origin: string,
    method: string,
    kind: string,
    headers: Record<string, string>,
    timeoutMs: number,
  ): Promise<void>;
  read(id: string): Promise<GrpcEvent>;
  write(id: string, bytes: Uint8Array): Promise<void>;
  finish(id: string): Promise<void>;
  cancel(id: string): Promise<void>;
}

type Options = {
  baseUrl: string;
  bridge: GrpcBridge;
  getAccessToken?: () => string | undefined | Promise<string | undefined>;
  getSessionSignal?: () => AbortSignal;
  defaultTimeoutMs?: number;
};

function terminalStatus(error: unknown): number | undefined {
  if (error instanceof Error && "code" in error && typeof error.code === "string") {
    const match = /^ERR_GRPC_STATUS_(\d+)$/.exec(error.code);
    const code = match ? Number(match[1]) : -1;
    if (code >= 0 && code <= 16) return code;
  }
  return undefined;
}

function bridgeError(error: unknown): ConnectError {
  const code = terminalStatus(error);
  if (code !== undefined && code !== 0 && error instanceof Error)
    return new ConnectError(error.message, code, undefined, undefined, error);
  return ConnectError.from(error);
}

export function createNativeGrpcTransport(options: Options): Transport {
  let sequence = 0;
  const prefix = `${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`;

  async function start<I extends DescMessage, O extends DescMessage>(
    method: DescMethodUnary<I, O> | DescMethodStreaming<I, O>,
    signal: AbortSignal | undefined,
    timeoutMs: number | undefined,
    headers: HeadersInit | undefined,
    input: AsyncIterable<MessageInitShape<I>>,
  ) {
    const id = `${prefix}-${++sequence}`;
    const header = new Headers();
    const trailer = new Headers();
    const requestHeaders = new Headers(headers);
    const signals = [signal, options.getSessionSignal?.()].filter(
      (value): value is AbortSignal => value !== undefined,
    );
    const controller = new AbortController();
    const iterator = input[Symbol.asyncIterator]();
    const state: { error?: ConnectError; closed: boolean; disposed: boolean } = {
      closed: false,
      disposed: false,
    };
    const cancel = () => {
      controller.abort();
      void options.bridge.cancel(id).catch(() => undefined);
      cleanup();
    };
    const abort = () => {
      state.error ??= new ConnectError("Request canceled", Code.Canceled);
      cancel();
    };
    for (const current of signals) current.addEventListener("abort", abort, { once: true });
    const interrupted = new Promise<never>((_, reject) => {
      controller.signal.addEventListener(
        "abort",
        () => reject(state.error ?? new ConnectError("Call closed", Code.Canceled)),
        { once: true },
      );
    });
    void interrupted.catch(() => undefined);

    function assertCurrent() {
      if (state.error) throw state.error;
      if (signals.some((current) => current.aborted))
        throw new ConnectError("Session changed", Code.Canceled);
    }

    function cleanup() {
      if (state.disposed) return;
      state.disposed = true;
      for (const current of signals) current.removeEventListener("abort", abort);
      controller.abort();
      if (input instanceof LatestStream) input.close();
      // Third-party producers can still be waiting for input during disposal.
      void Promise.resolve()
        .then(() => iterator.return?.())
        .catch(() => undefined);
    }

    async function read() {
      assertCurrent();
      const event = await options.bridge.read(id).catch((error: unknown) => {
        throw state.error ?? bridgeError(error);
      });
      assertCurrent();
      if (event.kind === "headers") {
        for (const [key, value] of Object.entries(event.metadata)) header.set(key, value);
      }
      if (event.kind === "close") {
        state.closed = true;
        for (const [key, value] of Object.entries(event.metadata)) trailer.set(key, value);
        cleanup();
        if (event.code !== 0) {
          throw new ConnectError(event.message, event.code, trailer);
        }
      }
      return event;
    }

    try {
      assertCurrent();
      const token = await Promise.race([options.getAccessToken?.(), interrupted]);
      assertCurrent();
      if (token) requestHeaders.set("authorization", `Bearer ${token}`);
      await Promise.race([
        options.bridge.open(
          id,
          options.baseUrl,
          `${method.parent.typeName}/${method.name}`,
          method.methodKind,
          Object.fromEntries(requestHeaders.entries()),
          timeoutMs ?? 0,
        ),
        interrupted,
      ]);
      assertCurrent();
      const write = async () => {
        while (!controller.signal.aborted) {
          const item = await Promise.race([iterator.next(), interrupted]);
          if (item.done) {
            await options.bridge.finish(id);
            return;
          }
          await options.bridge.write(id, toBinary(method.input, create(method.input, item.value)));
        }
      };
      void write().catch((error: unknown) => {
        if (state.closed || controller.signal.aborted) return;
        if (terminalStatus(error) !== undefined) return;
        state.error = bridgeError(error);
        cancel();
      });
      const first = await read();
      return {
        header,
        trailer,
        assertCurrent,
        message: (async function* () {
          try {
            if (first.kind === "message") yield fromBinary(method.output, first.bytes);
            while (!state.closed) {
              const event = await read();
              if (event.kind === "message") yield fromBinary(method.output, event.bytes);
            }
          } finally {
            if (!state.closed) cancel();
            cleanup();
          }
        })(),
      };
    } catch (error) {
      cancel();
      cleanup();
      throw state.error ?? bridgeError(error);
    }
  }

  return {
    async unary(method, signal, timeoutMs, headers, input) {
      const response = await start(
        method,
        signal,
        timeoutMs ?? options.defaultTimeoutMs ?? 15_000,
        headers,
        (async function* () {
          yield input;
        })(),
      );
      const messages: MessageShape<typeof method.output>[] = [];
      for await (const message of response.message) {
        messages.push(message);
        if (messages.length > 1) throw new ConnectError("Multiple unary responses", Code.Internal);
      }
      if (messages.length !== 1) throw new ConnectError("Missing unary response", Code.Internal);
      response.assertCurrent();
      return { ...response, stream: false, service: method.parent, method, message: messages[0] };
    },
    async stream(method, signal, timeoutMs, headers, input) {
      const response = await start(method, signal, timeoutMs, headers, input);
      return {
        ...response,
        stream: true,
        service: method.parent,
        method,
        message: response.message,
      };
    },
  };
}
