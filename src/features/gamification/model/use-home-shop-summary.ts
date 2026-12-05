"use client";

import { useMemo, useSyncExternalStore } from "react";

import type { StreakSummary } from "@/shared/api/gen/contracts/supporting/gamification/v1/message/gamification_messages_pb";

import { createGamificationBrowserClient } from "../api/shop-client";
import { subscribeVisibleRefresh } from "./subscribe-visible-refresh";

const emptySummary: { streak?: StreakSummary; balance?: bigint } = {};

function createSummaryStore() {
  let snapshot = emptySummary;
  function subscribe(listener: () => void) {
    const client = createGamificationBrowserClient();
    const controller = new AbortController();
    const options = { signal: controller.signal, timeoutMs: 5_000 };
    const requests = { active: false };
    const stop = subscribeVisibleRefresh(async () => {
      if (requests.active) return;
      requests.active = true;
      const [streak, wallet] = await Promise.allSettled([
        client.getStreak({}, options),
        client.getWallet({}, options),
      ]);
      requests.active = false;
      if (controller.signal.aborted) return;
      snapshot = {
        streak: streak.status === "fulfilled" ? streak.value.streakSummary : snapshot.streak,
        balance: wallet.status === "fulfilled" ? wallet.value.balance : snapshot.balance,
      };
      listener();
    }, 30_000);
    return () => {
      stop();
      controller.abort();
    };
  }
  return { subscribe, getSnapshot: () => snapshot };
}

export function useHomeShopSummary() {
  const { subscribe, getSnapshot } = useMemo(createSummaryStore, []);
  return useSyncExternalStore(subscribe, getSnapshot, () => emptySummary);
}
