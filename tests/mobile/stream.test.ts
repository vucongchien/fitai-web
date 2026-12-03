import { Code, ConnectError } from "@connectrpc/connect";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

import { reconnectingStream } from "../../apps/mobile/src/api/stream";

beforeEach(() => {
  vi.useFakeTimers();
});

afterEach(() => {
  vi.useRealTimers();
});

function opener(...steps: Array<number | Code>) {
  let calls = 0;
  const open = vi.fn(async function* () {
    const step = steps[Math.min(calls, steps.length - 1)];
    calls += 1;
    if (typeof step === "number" && step >= 1_000) {
      yield step;
      throw new ConnectError("dropped", Code.Unavailable);
    }
    if (step === 0) {
      yield 0;
      return;
    }
    throw new ConnectError("failed", step as Code);
  });
  return open;
}

async function collect(open: ReturnType<typeof opener>, limit = 100) {
  const values: number[] = [];
  const consume = (async () => {
    for await (const value of reconnectingStream(open, new AbortController().signal)) {
      values.push(value);
      if (values.length >= limit) break;
    }
  })();
  const settled = consume.then(
    () => undefined,
    (error: unknown) => error,
  );
  await vi.advanceTimersByTimeAsync(60_000);
  return { error: await settled, values };
}

it("retries a dropped stream", async () => {
  const open = opener(Code.Unavailable, Code.Unavailable, 0);
  const { error, values } = await collect(open);
  expect(error).toBeUndefined();
  expect(values).toEqual([0]);
  expect(open).toHaveBeenCalledTimes(3);
});

it("does not retry a permanent failure", async () => {
  const open = opener(Code.PermissionDenied);
  const { error } = await collect(open);
  expect(ConnectError.from(error).code).toBe(Code.PermissionDenied);
  expect(open).toHaveBeenCalledTimes(1);
});

it("gives up after the last delay", async () => {
  const open = opener(Code.Unavailable);
  const { error } = await collect(open);
  expect(ConnectError.from(error).code).toBe(Code.Unavailable);
  expect(open).toHaveBeenCalledTimes(4);
});

it("resets after a delivered value", async () => {
  const open = opener(1_000);
  const { values } = await collect(open, 6);
  expect(values).toHaveLength(6);
  expect(open.mock.calls.length).toBeGreaterThan(4);
});
