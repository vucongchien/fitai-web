import { Code, ConnectError } from "@connectrpc/connect";
import { queryOptions } from "@tanstack/react-query";

import type { MobileClients } from "../api/clients";

export function profileQuery(clients: MobileClients, sessionKey: string | undefined) {
  return queryOptions({
    queryKey: [sessionKey, "profile"],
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
