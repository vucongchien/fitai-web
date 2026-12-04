"use client";

import { deleteToken, getToken } from "firebase/messaging";
import { useCallback, useSyncExternalStore } from "react";

import { getMessagingIfSupported } from "@/shared/push/firebase-app";
import { registerDeviceToken, unregisterDeviceToken } from "@/shared/push/push-actions";

export interface PushSupport {
  supported: boolean;
  reason: string | null;
}

/** Relative push links open on the origin that showed them; keep local tabs out. */
export function isLocalOrigin(hostname: string): boolean {
  return (
    hostname === "localhost" ||
    hostname.endsWith(".localhost") ||
    hostname === "127.0.0.1" ||
    hostname === "[::1]"
  );
}

function localPushAllowed(): boolean {
  return process.env.NEXT_PUBLIC_ENABLE_LOCAL_PUSH === "true";
}

export function pushSupport(): PushSupport {
  if (typeof location !== "undefined" && isLocalOrigin(location.hostname) && !localPushAllowed()) {
    return { reason: "Notifications are only available on the live site.", supported: false };
  }
  if (typeof navigator === "undefined" || !("serviceWorker" in navigator)) {
    return { reason: "This browser does not support background notifications.", supported: false };
  }
  if (typeof PushManager === "undefined") {
    return { reason: "This browser does not support push messages.", supported: false };
  }
  if (typeof Notification === "undefined") {
    return { reason: "This browser does not support notifications.", supported: false };
  }
  return { reason: null, supported: true };
}

export type PushStatus = "idle" | "asking" | "granted" | "denied" | "unsupported" | "failed";

async function mintAndRegister(): Promise<PushStatus> {
  const messaging = await getMessagingIfSupported();
  if (!messaging) {
    return "unsupported";
  }

  // Register our own SW and hand it to FCM, rather than letting the SDK look
  // For /firebase-messaging-sw.js. One service worker, one push handler.
  const registration = await navigator.serviceWorker.register("/sw.js", { scope: "/" });
  const token = await getToken(messaging, {
    serviceWorkerRegistration: registration,
    vapidKey: process.env.NEXT_PUBLIC_FIREBASE_VAPID_KEY,
  }).catch((err) => {
    console.warn("[push] getToken failed:", err);
    return null;
  });

  if (!token) {
    return "failed";
  }

  return (await registerDeviceToken(token)) ? "granted" : "failed";
}

/** Drops a token this local origin registered earlier, so pushes stop landing here. */
async function releaseLocalToken(): Promise<void> {
  if (typeof Notification === "undefined" || Notification.permission !== "granted") {
    return;
  }
  const registration = await navigator.serviceWorker?.getRegistration("/");
  const messaging = registration ? await getMessagingIfSupported() : null;
  if (!registration || !messaging) {
    return;
  }
  const token = await getToken(messaging, {
    serviceWorkerRegistration: registration,
    vapidKey: process.env.NEXT_PUBLIC_FIREBASE_VAPID_KEY,
  }).catch(() => null);
  if (!token) {
    return;
  }
  await unregisterDeviceToken(token);
  await deleteToken(messaging).catch(() => false);
}

class PushRegistrationStore {
  private status: PushStatus = "idle";
  private initialized = false;
  private listeners = new Set<() => void>();

  getSnapshot = (): PushStatus => this.status;

  subscribe = (listener: () => void) => {
    this.listeners.add(listener);
    if (!this.initialized && typeof window !== "undefined") {
      void this.init();
    }
    return () => {
      this.listeners.delete(listener);
    };
  };

  private notify() {
    this.listeners.forEach((l) => l());
  }

  private async init() {
    this.initialized = true;
    if (isLocalOrigin(location.hostname) && !localPushAllowed()) {
      void releaseLocalToken().catch(() => undefined);
    }
    if (!pushSupport().supported) {
      this.status = "unsupported";
      this.notify();
      return;
    }
    if (Notification.permission === "denied") {
      this.status = "denied";
      this.notify();
      return;
    }
    if (Notification.permission !== "granted") {
      return;
    }

    // Optimistic: permission is granted
    this.status = "granted";
    this.notify();

    const next = await mintAndRegister();
    this.status = next;
    this.notify();
  }

  async enable() {
    if (!pushSupport().supported) {
      this.status = "unsupported";
      this.notify();
      return;
    }
    this.status = "asking";
    this.notify();

    // Must be called from a user gesture — browsers reject a bare prompt.
    const permission = await Notification.requestPermission();
    if (permission !== "granted") {
      this.status = "denied";
      this.notify();
      return;
    }

    this.status = await mintAndRegister();
    this.notify();
  }
}

const pushStore = new PushRegistrationStore();

export function usePushRegistration() {
  const status = useSyncExternalStore(
    pushStore.subscribe,
    pushStore.getSnapshot,
    () => "idle" as PushStatus,
  );

  const enable = useCallback(async () => {
    await pushStore.enable();
  }, []);

  return { enable, status };
}
