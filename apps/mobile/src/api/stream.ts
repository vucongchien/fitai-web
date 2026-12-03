import { Code, ConnectError } from "@connectrpc/connect";

export async function* managedStream<T>(
  open: (signal: AbortSignal) => AsyncIterable<T>,
  signal?: AbortSignal,
): AsyncGenerator<T> {
  const controller = new AbortController();
  const abort = () => controller.abort();
  signal?.addEventListener("abort", abort, { once: true });
  if (signal?.aborted) controller.abort();
  try {
    for await (const value of open(controller.signal)) yield value;
  } finally {
    signal?.removeEventListener("abort", abort);
    // Connect's client iterable deliberately omits return(); cancel explicitly.
    controller.abort();
  }
}

const TRANSIENT = new Set([Code.Unavailable, Code.DeadlineExceeded]);

export function isTransientFailure(failure: unknown): boolean {
  return TRANSIENT.has(ConnectError.from(failure).code);
}

function pause(ms: number, signal: AbortSignal): Promise<void> {
  return new Promise((resolve) => {
    const timer = setTimeout(done, ms);
    signal.addEventListener("abort", done, { once: true });
    function done() {
      clearTimeout(timer);
      signal.removeEventListener("abort", done);
      resolve();
    }
  });
}

export async function* reconnectingStream<T>(
  open: (signal: AbortSignal) => AsyncIterable<T>,
  signal: AbortSignal,
  delaysMs: readonly number[] = [1_000, 2_000, 4_000],
): AsyncGenerator<T> {
  for (let attempt = 0; ;) {
    let delivered = false;
    try {
      for await (const value of managedStream(open, signal)) {
        delivered = true;
        yield value;
      }
      return;
    } catch (failure) {
      if (signal.aborted || !isTransientFailure(failure)) throw failure;
      if (delivered) attempt = 0;
      const delay = delaysMs[attempt];
      if (delay === undefined) throw failure;
      attempt += 1;
      await pause(delay, signal);
      if (signal.aborted) return;
    }
  }
}
