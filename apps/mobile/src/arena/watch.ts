import { MatchStreamEventType } from "@fitai/contracts/contracts/core/solo_match/v1/message/match_message_pb";

import type { MobileClients } from "../api/clients";
import { managedStream, reconnectingStream } from "../api/stream";
import { requireNoActiveWorkout } from "../workout/active-workout-check";
import { ownedMatch } from "./model";

export async function watchArena(input: {
  clients: MobileClients;
  target: { kind: "queue" } | { kind: "invite"; code: string };
  userId?: string;
  signal: AbortSignal;
  onNotice: (notice: string) => void;
}): Promise<{ kind: "matched"; matchId: string } | { kind: "closed" | "disconnected" }> {
  const { clients, target, userId, signal, onNotice } = input;
  if (target.kind === "queue") {
    await requireNoActiveWorkout(clients.workouts, "searching for an opponent", signal);
    for await (const event of managedStream(
      (callSignal) => clients.arena.joinQueue({}, { signal: callSignal }),
      signal,
    )) {
      if (signal.aborted) break;
      onNotice(`${event.message} (${event.elapsedSeconds}s)`);
      if (event.type === MatchStreamEventType.MATCHED)
        return { kind: "matched", matchId: ownedMatch(event.match, userId).matchId };
    }
  } else {
    for await (const { event } of reconnectingStream(
      (callSignal) => clients.arena.watchInvite({ code: target.code }, { signal: callSignal }),
      signal,
    )) {
      if (signal.aborted) break;
      if (event.case === "matched")
        return { kind: "matched", matchId: ownedMatch(event.value, userId).matchId };
      if (event.case === "closed") return { kind: "closed" };
      onNotice("Waiting for your friend to accept…");
    }
  }
  return { kind: "disconnected" };
}
