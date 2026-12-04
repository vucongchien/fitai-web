import { Code, ConnectError } from "@connectrpc/connect";

import { leaveMatchClient } from "@/features/solo-match/api/solo-match-client";

/** Resolves to a message for the player, or null once they are out of the match. */
export async function leaveSoloMatch(
  matchId: string,
  leave: (matchId: string) => Promise<void> = leaveMatchClient,
): Promise<string | null> {
  try {
    await leave(matchId);
    return null;
  } catch (error) {
    const code = ConnectError.from(error).code;
    if (code === Code.NotFound) return null;
    if (code === Code.FailedPrecondition) return "The duel has already started.";
    return "Could not leave the match. Please try again.";
  }
}
