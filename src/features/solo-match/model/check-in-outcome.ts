import { fetchMatchByIdClient } from "@/features/solo-match/api/solo-match-client";
import type { SoloMatchSummary } from "@/features/solo-match/model/solo-match.types";

export type CheckInOutcome = "started" | "cancelled" | "completed" | "expired";

const RETRY_DELAYS_MS = [1_000, 2_000, 4_000, 8_000];
const GRACE_MS = 30_000;

const OUTCOMES: Partial<Record<SoloMatchSummary["status"], CheckInOutcome>> = {
  CANCELLED: "cancelled",
  COMPLETED: "completed",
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

// Asks the server after the check-in deadline until the match leaves PENDING_READY,
// because the server may settle the check-in a little after the local deadline.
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
  const giveUpAt = deadlineMs + GRACE_MS;
  let wait = Math.max(0, deadlineMs - Date.now());
  for (let attempt = 0; ; attempt += 1) {
    if (!(await delay(wait, signal))) return null;
    const current = await fetchMatch(matchId, signal).catch(() => null);
    if (signal.aborted) return null;
    const outcome = current ? OUTCOMES[current.status] : undefined;
    if (outcome) return outcome;
    const remaining = giveUpAt - Date.now();
    if (remaining <= 0) return "expired";
    wait = Math.min(RETRY_DELAYS_MS[Math.min(attempt, RETRY_DELAYS_MS.length - 1)], remaining);
  }
}
