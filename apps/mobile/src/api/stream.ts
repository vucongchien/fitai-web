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
