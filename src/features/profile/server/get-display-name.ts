import { createClient } from "@connectrpc/connect";
import "server-only";

import { ProfileService } from "@/shared/api/gen/contracts/supporting/profile/v1/service/profile_service_pb";
import { createServerTransport } from "@/shared/api/server/transport";
import { getAuthenticatedSession } from "@/shared/auth/session";

/** The signed-in person's name from their profile; empty when unknown. */
export async function getDisplayName(): Promise<string> {
  const { accessToken, userId } = await getAuthenticatedSession();
  if (!accessToken || !userId || !process.env.FITAI_RPC_URL) {
    return "";
  }
  try {
    const client = createClient(ProfileService, createServerTransport(accessToken));
    const profile = await client.getProfile({ userId });
    return profile.fullName.trim();
  } catch {
    return "";
  }
}
