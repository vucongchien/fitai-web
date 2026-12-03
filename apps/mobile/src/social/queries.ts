import { infiniteQueryOptions, queryOptions } from "@tanstack/react-query";

import type { MobileClients } from "../api/clients";
import { nextCursor } from "./model";

export function feedQuery(
  clients: MobileClients,
  account: string | undefined,
  mode: "all" | "following",
) {
  return infiniteQueryOptions({
    queryKey: [account, "social", "feed", mode],
    initialPageParam: "",
    queryFn: ({ pageParam, signal }) =>
      clients.social.getActivityFeed(
        { feedMode: mode, cursor: pageParam, pageSize: 20 },
        { signal },
      ),
    getNextPageParam: (last, _pages, _param, params) => nextCursor(last.nextCursor, params),
  });
}

export function postQuery(clients: MobileClients, account: string | undefined, id: string) {
  return queryOptions({
    queryKey: [account, "social", "post", id],
    queryFn: ({ signal }) => clients.social.getFeedItem({ feedItemId: id }, { signal }),
    enabled: Boolean(id),
    staleTime: 0,
  });
}

export function commentsQuery(clients: MobileClients, account: string | undefined, id: string) {
  return infiniteQueryOptions({
    queryKey: [account, "social", "comments", id],
    initialPageParam: "",
    queryFn: ({ pageParam, signal }) =>
      clients.social.listComments({ feedItemId: id, cursor: pageParam, pageSize: 20 }, { signal }),
    getNextPageParam: (last, _pages, _param, params) => nextCursor(last.nextCursor, params),
    enabled: Boolean(id),
  });
}

export function profileFeedQuery(clients: MobileClients, account: string | undefined, id: string) {
  return infiniteQueryOptions({
    queryKey: [account, "social", "profile-feed", id],
    initialPageParam: "",
    queryFn: ({ pageParam, signal }) =>
      clients.social.getUserProfileFeed(
        { userId: id, cursor: pageParam, pageSize: 20 },
        { signal },
      ),
    getNextPageParam: (last, _pages, _param, params) => nextCursor(last.nextCursor, params),
    enabled: Boolean(id),
  });
}

export function socialProfileQuery(
  clients: MobileClients,
  account: string | undefined,
  id: string,
) {
  return queryOptions({
    queryKey: [account, "social", "profile", id],
    queryFn: ({ signal }) => clients.social.getSocialSummary({ userId: id }, { signal }),
    enabled: Boolean(id),
  });
}
