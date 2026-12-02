import "server-only";
import { Code, ConnectError, createClient } from "@connectrpc/connect";

import { timestampToIso } from "@/features/solo-match/domain/match-state";
import { InviteStatus } from "@/shared/api/gen/contracts/core/solo_match/v1/message/invite_message_pb";
import { SoloMatchService } from "@/shared/api/gen/contracts/core/solo_match/v1/service/solo_match_service_pb";
import { createServerTransport } from "@/shared/api/server/transport";

async function getSoloInvite(code: string) {
  const client = createClient(SoloMatchService, createServerTransport());
  return client.getInvite({ code }, { timeoutMs: 5_000 });
}

export async function getSoloInviteView(code: string | undefined) {
  if (!code) return { status: "closed" } as const;
  try {
    const response = await getSoloInvite(code);
    const expiry = timestampToIso(response.expiresAt);
    const serverTime = timestampToIso(response.serverTime);
    if (response.status !== InviteStatus.OPEN || !expiry || !serverTime) {
      return { status: "closed" } as const;
    }
    return {
      status: "open",
      invite: {
        name: response.inviterDisplayName || "Challenger",
        avatarUrl: /^https?:\/\//i.test(response.inviterAvatarUrl) ? response.inviterAvatarUrl : "",
        remainingSeconds: Math.max(
          0,
          Math.ceil((Date.parse(expiry) - Date.parse(serverTime)) / 1000),
        ),
      },
    } as const;
  } catch (error) {
    switch (ConnectError.from(error).code) {
      case Code.NotFound:
        return { status: "closed" } as const;
      case Code.Unauthenticated:
        return { status: "auth" } as const;
      default:
        return { status: "unavailable" } as const;
    }
  }
}
