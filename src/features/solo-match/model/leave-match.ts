import { Code, ConnectError } from "@connectrpc/connect";

import {
  fetchMatchByIdClient,
  leaveMatchClient,
} from "@/features/solo-match/api/solo-match-client";
import type { SoloMatchSummary } from "@/features/solo-match/model/solo-match.types";

const RETRY_MESSAGE = "Could not leave the match. Please try again.";

interface LeaveMatchDeps {
  leave?: (matchId: string) => Promise<void>;
  fetchMatch?: (matchId: string) => Promise<SoloMatchSummary | null>;
}

/** Resolves to a message for the player, or null once they are out of the match. */
export async function leaveSoloMatch(
  matchId: string,
  { leave = leaveMatchClient, fetchMatch = fetchMatchByIdClient }: LeaveMatchDeps = {},
): Promise<string | null> {
  try {
    await leave(matchId);
    return null;
  } catch (error) {
    const code = ConnectError.from(error).code;
    if (code === Code.NotFound) return null;
    if (code !== Code.FailedPrecondition) return RETRY_MESSAGE;
  }

  // The server refuses once the match left PENDING_READY: started, or already ended.
  try {
    const current = await fetchMatch(matchId);
    return current?.status === "IN_PROGRESS" ? "The duel has already started." : null;
  } catch {
    return RETRY_MESSAGE;
  }
}
