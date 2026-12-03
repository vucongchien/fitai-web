import { Code, ConnectError } from "@connectrpc/connect";

import type { MobileClients } from "../api/clients";

export async function requireNoActiveWorkout(
  workouts: Pick<MobileClients["workouts"], "getActiveWorkoutSession">,
  action: string,
  signal?: AbortSignal,
) {
  const current = await workouts.getActiveWorkoutSession({}, { signal });
  if (current.session)
    throw new ConnectError(
      `Finish your current workout before ${action}.`,
      Code.FailedPrecondition,
    );
}
