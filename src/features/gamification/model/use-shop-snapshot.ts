"use client";

import { useState, useSyncExternalStore } from "react";

import type { GetShopResponse } from "@/shared/api/gen/contracts/supporting/gamification/v1/message/gamification_messages_pb";

import { createGamificationBrowserClient } from "../api/shop-client";
import { subscribeVisibleRefresh } from "./subscribe-visible-refresh";

export function createShopSnapshot(initial: GetShopResponse | null) {
  let snapshot = initial;
  let request: AbortController | undefined;
  let stopPolling: (() => void) | undefined;
  const listeners = new Set<() => void>();

  function publish(value: GetShopResponse | null) {
    snapshot = value;
    for (const listener of listeners) listener();
  }

  async function refresh() {
    request?.abort();
    const controller = new AbortController();
    request = controller;
    try {
      const next = await createGamificationBrowserClient().getShop(
        {},
        { signal: controller.signal, timeoutMs: 5_000 },
      );
      if (request === controller) publish(next);
    } finally {
      if (request === controller) request = undefined;
    }
  }

  function subscribe(listener: () => void) {
    listeners.add(listener);
    stopPolling ??= subscribeVisibleRefresh(() => {
      if (request) return;
      void refresh().catch(() => {});
    }, 15_000);
    return () => {
      listeners.delete(listener);
      if (listeners.size === 0) {
        stopPolling?.();
        stopPolling = undefined;
        request?.abort();
        request = undefined;
      }
    };
  }

  return { getSnapshot: () => snapshot, subscribe, refresh };
}

export function useShopSnapshot(initial: GetShopResponse | null) {
  const [store] = useState(() => createShopSnapshot(initial));
  const shop = useSyncExternalStore(store.subscribe, store.getSnapshot, () => initial);
  return { shop, refresh: store.refresh };
}
