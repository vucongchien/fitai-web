"use client";

import { deleteToken, getToken } from "firebase/messaging";
import { useCallback, useSyncExternalStore } from "react";

import { getMessagingIfSupported } from "@/shared/push/firebase-app";
import { registerDeviceToken, unregisterDeviceToken } from "@/shared/push/push-actions";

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

function pushSupported(): boolean {
  if (isLocalOrigin(location.hostname) && !localPushAllowed()) {
    return false;
  }
  return (
    "serviceWorker" in navigator &&
    typeof PushManager !== "undefined" &&
    typeof Notification !== "undefined"
  );
}

/** iOS only exposes web push to apps opened from the home screen. */
export function needsHomeScreenInstall(): boolean {
  if (typeof navigator === "undefined" || typeof Notification !== "undefined") {
    return false;
  }
  const isTouchMac = navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1;
  return isTouchMac || /iPhone|iPad|iPod/.test(navigator.userAgent);
}

export type PushStatus =
  | "checking"
  | "idle"
  | "asking"
  | "granted"
  | "denied"
  | "unsupported"
  | "failed";

async function registerDevice(): Promise<PushStatus> {
  try {
    return await mintAndRegister();
  } catch (err) {
    console.warn("[push] registration failed:", err);
    return "failed";
  }
}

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
  private status: PushStatus = "checking";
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

  private setStatus(status: PushStatus) {
    this.status = status;
    this.listeners.forEach((l) => l());
  }

  private async init() {
    this.initialized = true;
    if (isLocalOrigin(location.hostname) && !localPushAllowed()) {
      void releaseLocalToken().catch(() => undefined);
    }
    if (!pushSupported()) {
      this.setStatus("unsupported");
      return;
    }
    void this.watchPermission();
    await this.syncPermission();
  }

  private async syncPermission() {
    if (Notification.permission === "denied") {
      this.setStatus("denied");
      return;
    }
    if (Notification.permission !== "granted") {
      this.setStatus("idle");
      return;
    }
    // Optimistic: returning users should not see the switch flip on every load.
    this.setStatus("granted");
    this.setStatus(await registerDevice());
  }

  /** Follows changes made in the browser's own site settings. */
  private async watchPermission() {
    try {
      const permission = await navigator.permissions.query({ name: "notifications" });
      permission.addEventListener("change", () => {
        const alreadyOn = this.status === "granted" && Notification.permission === "granted";
        if (this.status !== "asking" && !alreadyOn) {
          void this.syncPermission();
        }
      });
    } catch {
      // Not queryable here: the next page load reads the permission again.
    }
  }

  async enable(): Promise<PushStatus> {
    if (!pushSupported()) {
      this.setStatus("unsupported");
      return this.status;
    }
    this.setStatus("asking");

    // Must be called from a user gesture: browsers reject a bare prompt.
    const permission = await Notification.requestPermission();
    if (permission === "granted") {
      this.setStatus(await registerDevice());
    } else {
      // "default" means the dialog was closed without an answer.
      this.setStatus(permission === "denied" ? "denied" : "idle");
    }
    return this.status;
  }
}

const pushStore = new PushRegistrationStore();

export function usePushRegistration() {
  const status = useSyncExternalStore(
    pushStore.subscribe,
    pushStore.getSnapshot,
    () => "checking" as PushStatus,
  );

  const enable = useCallback(() => pushStore.enable(), []);

  return { enable, status };
}
