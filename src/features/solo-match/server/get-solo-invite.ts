import "server-only";
import { createClient } from "@connectrpc/connect";

import { SoloMatchService } from "@/shared/api/gen/contracts/core/solo_match/v1/service/solo_match_service_pb";
import { createServerTransport } from "@/shared/api/server/transport";

export async function getSoloInvite(code: string) {
  const client = createClient(SoloMatchService, createServerTransport());
  return client.getInvite({ code }, { timeoutMs: 5_000 });
}
