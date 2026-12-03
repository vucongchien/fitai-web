import { createClient } from "@connectrpc/connect";
import "server-only";

import { GamificationService } from "@/shared/api/gen/contracts/supporting/gamification/v1/service/gamification_service_pb";
import { createServerTransport } from "@/shared/api/server/transport";
import { getAccessToken } from "@/shared/auth/session";

import { claimedShareRewardOn } from "../model/share-reward";

/** Recent ledger lines are enough: at most a handful of rewards land per day. */
const RECENT_ENTRIES = 50;

/** Whether sharing a workout now would still earn today's FitCoins; false when unknown. */
export async function isShareRewardAvailable(now?: Date): Promise<boolean> {
  const accessToken = await getAccessToken();
  if (!accessToken || !process.env.FITAI_RPC_URL) {
    return false;
  }
  try {
    const client = createClient(GamificationService, createServerTransport(accessToken));
    const { entries } = await client.listTransactions({ limit: RECENT_ENTRIES });
    return !claimedShareRewardOn(entries, now ?? new Date());
  } catch {
    return false;
  }
}
