"use client";

import { useRouter } from "next/navigation";
import { useCallback, useSyncExternalStore } from "react";

export function RefreshPendingResult() {
  const router = useRouter();

  const subscribe = useCallback(() => {
    const timer = window.setInterval(() => {
      if (document.visibilityState === "visible") router.refresh();
    }, 3000);
    return () => window.clearInterval(timer);
  }, [router]);
  useSyncExternalStore(
    subscribe,
    () => null,
    () => null,
  );

  return null;
}
