import { createClient } from "@connectrpc/connect";
import { createConnectTransport } from "@connectrpc/connect-web";

import { GamificationService } from "@/shared/api/gen/contracts/supporting/gamification/v1/service/gamification_service_pb";

export function createGamificationBrowserClient() {
  return createClient(
    GamificationService,
    createConnectTransport({ baseUrl: "/rpc", useBinaryFormat: true }),
  );
}
