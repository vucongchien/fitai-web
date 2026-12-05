import { fetchMatchByIdClient } from "@/features/solo-match/api/solo-match-client";
import type { SoloMatchSummary } from "@/features/solo-match/model/solo-match.types";

/** "left" means the server cancelled the match before its own deadline, so a player backed out. */
export type CheckInOutcome = "started" | "left" | "cancelled" | "completed" | "expired";

const RETRY_DELAYS_MS = [1_000, 2_000, 4_000, 8_000];
const GRACE_MS = 30_000;
const POLL_MS = 3_000;

const OUTCOMES: Partial<Record<SoloMatchSummary["status"], CheckInOutcome>> = {
  CANCELLED: "cancelled",
  COMPLETED: "completed",
  FORFEITED: "completed",
  IN_PROGRESS: "started",
};

function delay(ms: number, signal: AbortSignal): Promise<boolean> {
  return new Promise((resolve) => {
    if (signal.aborted) return resolve(false);
    const timer = setTimeout(() => {
      signal.removeEventListener("abort", onAbort);
      resolve(true);
    }, ms);
    function onAbort() {
      clearTimeout(timer);
      resolve(false);
    }
    signal.addEventListener("abort", onAbort, { once: true });
  });
}

function endedBeforeDeadline(match: SoloMatchSummary) {
  if (!match.endedAtIso || !match.readyDeadlineIso) return false;
  return Date.parse(match.endedAtIso) < Date.parse(match.readyDeadlineIso);
}

function nextPollDelay(nowMs: number, deadlineMs: number, pollsAfterDeadline: number) {
  if (nowMs < deadlineMs) return Math.min(POLL_MS, deadlineMs - nowMs);
  if (pollsAfterDeadline === 0) return 0;
  const remaining = deadlineMs + GRACE_MS - nowMs;
  if (remaining <= 0) return null;
  return Math.min(
    RETRY_DELAYS_MS[Math.min(pollsAfterDeadline - 1, RETRY_DELAYS_MS.length - 1)],
    remaining,
  );
}

// Polls during the check-in window so a player who leaves is noticed at once, then keeps
// asking past the deadline because the server may settle the check-in a little late.
export async function waitForCheckInOutcome({
  matchId,
  deadlineMs,
  signal,
  fetchMatch = fetchMatchByIdClient,
}: {
  matchId: string;
  deadlineMs: number;
  signal: AbortSignal;
  fetchMatch?: (matchId: string, signal: AbortSignal) => Promise<SoloMatchSummary | null>;
}): Promise<CheckInOutcome | null> {
  for (let pollsAfterDeadline = 0; ;) {
    const wait = nextPollDelay(Date.now(), deadlineMs, pollsAfterDeadline);
    if (wait === null) return "expired";
    if (!(await delay(wait, signal))) return null;
    if (Date.now() >= deadlineMs) pollsAfterDeadline += 1;
    const current = await fetchMatch(matchId, signal).catch(() => null);
    if (signal.aborted) return null;
    if (!current) continue;
    const outcome = OUTCOMES[current.status];
    if (outcome === "cancelled" && endedBeforeDeadline(current)) return "left";
    if (outcome) return outcome;
  }
}
