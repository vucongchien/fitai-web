import { afterEach, beforeEach, expect, it, vi } from "vitest";

import { waitForCheckInOutcome } from "@/features/solo-match/model/check-in-outcome";
import type {
  SoloMatchStatus,
  SoloMatchSummary,
} from "@/features/solo-match/model/solo-match.types";

const deadlineMs = Date.parse("2026-12-03T12:01:00Z");

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(new Date("2026-12-03T12:00:00Z"));
});

afterEach(() => {
  vi.useRealTimers();
});

function matchWith(status: SoloMatchStatus) {
  return { matchId: "match-1", status } as SoloMatchSummary;
}

function sequence(...statuses: SoloMatchStatus[]) {
  const calls: number[] = [];
  const fetchMatch = vi.fn(async () => {
    calls.push(Date.now());
    return matchWith(statuses[Math.min(calls.length, statuses.length) - 1]);
  });
  return { calls, fetchMatch };
}

const serverDeadlineIso = new Date(deadlineMs).toISOString();

/** From `atMs` the server reports the match cancelled, stamped with when it ended. */
function cancelledFrom(atMs: number, endedAtMs = atMs) {
  const calls: number[] = [];
  const fetchMatch = vi.fn(async () => {
    calls.push(Date.now());
    if (Date.now() < atMs) return matchWith("PENDING_READY");
    return {
      ...matchWith("CANCELLED"),
      endedAtIso: new Date(endedAtMs).toISOString(),
      readyDeadlineIso: serverDeadlineIso,
    } as SoloMatchSummary;
  });
  return { calls, fetchMatch };
}

it("reports a cancellation found after the deadline", async () => {
  const { calls, fetchMatch } = cancelledFrom(deadlineMs + 3_000);
  const outcome = waitForCheckInOutcome({
    deadlineMs,
    fetchMatch,
    matchId: "match-1",
    signal: new AbortController().signal,
  });
  await vi.advanceTimersByTimeAsync(70_000);
  await expect(outcome).resolves.toBe("cancelled");
  expect(calls.filter((at) => at >= deadlineMs)).toEqual([
    deadlineMs,
    deadlineMs + 1_000,
    deadlineMs + 3_000,
  ]);
});

it("checks every 3 seconds while waiting and reports an opponent who left as left", async () => {
  const start = Date.now();
  const { calls, fetchMatch } = cancelledFrom(start + 6_000);
  const outcome = waitForCheckInOutcome({
    deadlineMs,
    fetchMatch,
    matchId: "match-1",
    signal: new AbortController().signal,
  });
  await vi.advanceTimersByTimeAsync(10_000);
  await expect(outcome).resolves.toBe("left");
  expect(calls).toEqual([start + 3_000, start + 6_000]);
});

it("reports a started match", async () => {
  const { fetchMatch } = sequence("IN_PROGRESS");
  const outcome = waitForCheckInOutcome({
    deadlineMs,
    fetchMatch,
    matchId: "match-1",
    signal: new AbortController().signal,
  });
  await vi.advanceTimersByTimeAsync(60_000);
  await expect(outcome).resolves.toBe("started");
});

it("expires after the grace period", async () => {
  const { calls, fetchMatch } = sequence("PENDING_READY");
  const outcome = waitForCheckInOutcome({
    deadlineMs,
    fetchMatch,
    matchId: "match-1",
    signal: new AbortController().signal,
  });
  await vi.advanceTimersByTimeAsync(90_000);
  await expect(outcome).resolves.toBe("expired");
  const settledCalls = calls.length;
  expect(Math.max(...calls)).toBeLessThanOrEqual(deadlineMs + 30_000);
  await vi.advanceTimersByTimeAsync(60_000);
  expect(calls).toHaveLength(settledCalls);
});

it("treats a failed fetch as still pending", async () => {
  const fetchMatch = vi
    .fn()
    .mockRejectedValueOnce(new Error("offline"))
    .mockResolvedValueOnce(matchWith("COMPLETED"));
  const outcome = waitForCheckInOutcome({
    deadlineMs,
    fetchMatch,
    matchId: "match-1",
    signal: new AbortController().signal,
  });
  await vi.advanceTimersByTimeAsync(62_000);
  await expect(outcome).resolves.toBe("completed");
});

it("stops when aborted", async () => {
  const { calls, fetchMatch } = sequence("PENDING_READY");
  const controller = new AbortController();
  const outcome = waitForCheckInOutcome({
    deadlineMs,
    fetchMatch,
    matchId: "match-1",
    signal: controller.signal,
  });
  await vi.advanceTimersByTimeAsync(60_000);
  controller.abort();
  await expect(outcome).resolves.toBeNull();
  const settledCalls = calls.length;
  await vi.advanceTimersByTimeAsync(60_000);
  expect(calls).toHaveLength(settledCalls);
});

it("trusts the server clock: a no-show cancellation seen early is not an opponent leaving", async () => {
  const { fetchMatch } = cancelledFrom(Date.now() + 3_000, deadlineMs + 2_000);
  const outcome = waitForCheckInOutcome({
    deadlineMs,
    fetchMatch,
    matchId: "match-1",
    signal: new AbortController().signal,
  });
  await vi.advanceTimersByTimeAsync(4_000);
  await expect(outcome).resolves.toBe("cancelled");
});
