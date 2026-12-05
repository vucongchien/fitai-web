"use client";

import { useCallback, useSyncExternalStore } from "react";

import type { AvatarAppearance } from "@/shared/api/gen/contracts/supporting/gamification/v1/message/gamification_messages_pb";

import { createGamificationBrowserClient } from "../api/shop-client";
import { subscribeVisibleRefresh } from "./subscribe-visible-refresh";

const UUID = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/iu;
const REFRESH_MS = 15_000;

export function mergeAvatarAppearances(
  previous: ReadonlyMap<string, AvatarAppearance>,
  incoming: readonly AvatarAppearance[],
) {
  let result: Map<string, AvatarAppearance> | undefined;
  for (const appearance of incoming) {
    const id = appearance.userId.toLowerCase();
    const current = (result ?? previous).get(id);
    if (!current || appearance.revision > current.revision) {
      result ??= new Map(previous);
      result.set(id, appearance);
    }
  }
  return result ?? previous;
}

const emptyAppearances: ReadonlyMap<string, AvatarAppearance> = new Map();

function createAppearanceStore() {
  let snapshot = emptyAppearances;
  let controller: AbortController | undefined;
  let stopPolling: (() => void) | undefined;
  const subscribers = new Map<() => void, string[]>();

  function activeIds() {
    return [...new Set([...subscribers.values()].flat())].sort();
  }

  async function refresh() {
    if (controller || document.visibilityState === "hidden" || subscribers.size === 0) return;
    const ids = activeIds();
    const request = new AbortController();
    controller = request;
    try {
      const client = createGamificationBrowserClient();
      const requests = [];
      for (let index = 0; index < ids.length; index += 100) {
        requests.push(
          client.batchGetAvatarAppearances(
            { userIds: ids.slice(index, index + 100) },
            { signal: request.signal, timeoutMs: 5_000 },
          ),
        );
      }
      const responses = await Promise.allSettled(requests);
      if (request.signal.aborted) return;
      const incoming = responses.flatMap((result) =>
        result.status === "fulfilled" ? result.value.appearances : [],
      );
      const next = mergeAvatarAppearances(snapshot, incoming);
      if (next !== snapshot) {
        snapshot = next;
        for (const listener of subscribers.keys()) listener();
      }
    } finally {
      if (controller === request) {
        controller = undefined;
        if (ids.join(",") !== activeIds().join(",")) void refresh();
      }
    }
  }

  function subscribe(key: string, listener: () => void) {
    if (!key) return () => {};
    subscribers.set(listener, key.split(","));
    if (stopPolling) void refresh();
    else stopPolling = subscribeVisibleRefresh(refresh, REFRESH_MS);
    return () => {
      subscribers.delete(listener);
      if (subscribers.size === 0) {
        stopPolling?.();
        stopPolling = undefined;
        controller?.abort();
        controller = undefined;
      }
    };
  }
  return { getSnapshot: () => snapshot, subscribe };
}

const appearances = createAppearanceStore();

export function useAvatarAppearances(userIds: readonly (string | undefined)[]) {
  const key = [...new Set(userIds.flatMap((id) => (id && UUID.test(id) ? [id.toLowerCase()] : [])))]
    .sort()
    .join(",");
  const subscribe = useCallback(
    (listener: () => void) => appearances.subscribe(key, listener),
    [key],
  );
  return useSyncExternalStore(subscribe, appearances.getSnapshot, () => emptyAppearances);
}
