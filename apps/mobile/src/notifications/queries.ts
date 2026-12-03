import type { MobileClients } from "../api/clients";
import { nextNotificationOffset } from "./model";

export function notificationQuery(
  clients: { notifications: Pick<MobileClients["notifications"], "listNotifications"> },
  sessionKey?: string,
) {
  return {
    queryKey: [sessionKey, "notifications"],
    initialPageParam: 0,
    queryFn: ({ signal, pageParam }: { signal: AbortSignal; pageParam: number }) =>
      clients.notifications.listNotifications({ limit: 20, offset: pageParam }, { signal }),
    getNextPageParam: (
      last: Awaited<ReturnType<MobileClients["notifications"]["listNotifications"]>>,
      _pages: unknown[],
      offset: number,
    ) => nextNotificationOffset(last.notifications.length, offset, last.totalCount),
  };
}
