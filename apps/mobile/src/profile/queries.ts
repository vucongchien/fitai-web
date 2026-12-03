import { Code, ConnectError } from "@connectrpc/connect";
import { queryOptions } from "@tanstack/react-query";

import type { MobileClients } from "../api/clients";
import { mobileKeys } from "../api/query-keys";

export function profileQuery(clients: MobileClients, sessionKey: string | undefined) {
  return queryOptions({
    queryKey: mobileKeys.profile(sessionKey),
    queryFn: async ({ signal }) => {
      try {
        return await clients.profile.getProfile({}, { signal });
      } catch (error) {
        if (ConnectError.from(error).code === Code.NotFound) return null;
        throw error;
      }
    },
  });
}
