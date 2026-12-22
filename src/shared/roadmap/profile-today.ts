import "server-only";
import { createClient, type Transport } from "@connectrpc/connect";

import { ProfileService } from "@/shared/api/gen/contracts/supporting/profile/v1/service/profile_service_pb";
import { resolveTimeZone, toZonedDayKey, type DayKey } from "@/shared/calendar/day-key";

/** Today in the athlete's profile zone; the server's own clock runs on UTC. */
export async function profileTodayKey(transport: Transport, userId: string): Promise<DayKey> {
  const zone = await createClient(ProfileService, transport)
    .getProfile({ userId })
    .then((profile) => profile.timezone)
    .catch((error: unknown) => {
      console.warn("[profileTodayKey] profile unavailable, using default zone:", error);
      return undefined;
    });
  return toZonedDayKey(new Date(), resolveTimeZone(zone))!;
}
