"use client";

import { useQueryClient } from "@tanstack/react-query";
import { onMessage } from "firebase/messaging";
import { useRouter } from "next/navigation";
import { useCallback, useRef, useState, useSyncExternalStore } from "react";
import { preload } from "react-dom";

import {
  getNotificationArtworkKind,
  resolveNotificationHref,
} from "@/features/notification/model/notification-routing";
import { markNotificationAsReadAction } from "@/features/notification/server/notification-actions";
import { generationStore } from "@/features/roadmap/model/generation-store";
import { invalidateCachedThread, socialQueryKeys } from "@/features/social/lib/post-cache";
import { notificationMascots } from "@/shared/mascots/notifications";
import { badgeAnnouncements } from "@/shared/push/badge-announcements";
import { getMessagingIfSupported } from "@/shared/push/firebase-app";
import { usePushRegistration } from "@/shared/push/use-push-registration";
import { notificationBadgeStore } from "@/shared/ui/header-actions";
import { notificationListStore } from "@/shared/ui/side-panel/quick-notifications-pane";
import { toast } from "@/shared/ui/toast";

import { AchievementCelebration, type AchievementNotice } from "./achievement-celebration";

import styles from "./foreground-push-notification.module.css";

const CHIME_COOLDOWN_MS = 1500;
const PUSH_REFRESH_THROTTLE_MS = 2500;
const BADGE_UNLOCKED_EVENT = "contracts.supporting.gamification.v1.badgeUnlocked";
let lastChimeAt = 0;

function playNotificationChime() {
  if (typeof window === "undefined") return;
  const now = Date.now();
  if (now - lastChimeAt < CHIME_COOLDOWN_MS) return;
  lastChimeAt = now;
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(880, ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(1320, ctx.currentTime + 0.12);
    gain.gain.setValueAtTime(0.08, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.28);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.3);
    osc.onended = () => {
      void ctx.close();
    };
  } catch {
    // Autoplay policy may block sound before user interaction.
  }
}

type RefreshFlushHandler = (feedItemIds: string[]) => void;

export function createPushRefreshCoalescer(
  onFlush: RefreshFlushHandler,
  windowMs: number = PUSH_REFRESH_THROTTLE_MS,
) {
  let cooldownTimer: ReturnType<typeof setTimeout> | null = null;
  let hasTrailing = false;
  const pendingFeedItemIds = new Set<string>();

  function flushNow() {
    const ids = Array.from(pendingFeedItemIds);
    pendingFeedItemIds.clear();
    hasTrailing = false;
    onFlush(ids);
    cooldownTimer = setTimeout(() => {
      cooldownTimer = null;
      if (hasTrailing) {
        flushNow();
      }
    }, windowMs);
  }

  return {
    schedule(feedItemId?: string) {
      if (feedItemId) {
        pendingFeedItemIds.add(feedItemId);
      }
      if (cooldownTimer === null) {
        flushNow();
      } else {
        hasTrailing = true;
      }
    },
    reset() {
      if (cooldownTimer !== null) {
        clearTimeout(cooldownTimer);
        cooldownTimer = null;
      }
      hasTrailing = false;
      pendingFeedItemIds.clear();
    },
  };
}

const activeHandlers = new Set<RefreshFlushHandler>();
let activeNavigate: ((href: string) => void) | null = null;
let activeCelebrate: ((notice: AchievementNotice) => void) | null = null;
let listenerInitialized = false;
let lastPushKey = "";
let lastPushAt = 0;

const pushRefreshCoalescer = createPushRefreshCoalescer((feedItemIds) => {
  void notificationBadgeStore.refresh();
  void notificationListStore.refresh();
  activeHandlers.forEach((fn) => fn(feedItemIds));
});

function navigateFromPushToast(href: string, data?: Record<string, string>) {
  const notificationId = data?.notificationId;
  if (notificationId) {
    notificationListStore.markReadOptimistic(notificationId);
    void markNotificationAsReadAction(notificationId).then(() => notificationBadgeStore.refresh());
  }
  if (activeNavigate) {
    activeNavigate(href);
  } else if (typeof globalThis.window !== "undefined") {
    globalThis.window.location.assign(href);
  }
}

const GENERATION_OUTCOMES: Record<string, "succeeded" | "failed"> = {
  "contracts.core.coaching.v1.event.RoadmapInitiated": "succeeded",
  "contracts.core.coaching.v1.event.RoadmapGenerationFailed": "failed",
};

/** False when the watcher already announced this generation outcome. */
export function noteRoadmapGeneration(data?: Record<string, string>): boolean {
  const outcome = data?.eventType ? GENERATION_OUTCOMES[data.eventType] : undefined;
  const generationId = data?.generationId;
  if (!outcome || !generationId) {
    return true;
  }
  const current = generationStore.get();
  if (current?.id === generationId) {
    generationStore.set({ ...current, status: outcome });
  }
  return generationStore.announce(generationId, outcome);
}

function dispatchPush(title: string, body: string, data?: Record<string, string>) {
  const isBadgeUnlock = data?.eventType === BADGE_UNLOCKED_EVENT;
  const achievementId = data?.eventId || data?.notificationId;
  const key = isBadgeUnlock && achievementId ? achievementId : `${title}|${body}`;
  const now = Date.now();
  if (key === lastPushKey && now - lastPushAt < 1500) {
    return;
  }
  lastPushKey = key;
  lastPushAt = now;

  if (data?.feedItemId) {
    invalidateCachedThread(data.feedItemId);
  }

  if (!noteRoadmapGeneration(data)) {
    // The status watcher already showed this outcome: refresh only.
    pushRefreshCoalescer.schedule(data?.feedItemId);
    return;
  }

  if (isBadgeUnlock && data?.badgeCode && !badgeAnnouncements.claim(data.badgeCode, "push")) {
    pushRefreshCoalescer.schedule();
    return;
  }

  const image = notificationMascots[getNotificationArtworkKind(title, data)];
  preload(image, { as: "image", fetchPriority: "high" });
  playNotificationChime();
  if (isBadgeUnlock && activeCelebrate) {
    activeCelebrate({ id: key, title, body, data });
    pushRefreshCoalescer.schedule();
    return;
  }

  const targetHref = resolveNotificationHref(data) ?? "/notifications";
  toast.info(title, {
    className: styles.notification,
    description: body || undefined,
    image,
    onClick: () => navigateFromPushToast(targetHref, data),
  });
  pushRefreshCoalescer.schedule(data?.feedItemId);
}

function ensureGlobalListeners() {
  if (typeof window === "undefined" || listenerInitialized) return;
  listenerInitialized = true;

  if ("serviceWorker" in navigator) {
    void navigator.serviceWorker.getRegistration("/").then((reg) => reg?.update());
    navigator.serviceWorker.addEventListener("message", (event: MessageEvent) => {
      const msg = event.data as
        | { type?: string; title?: string; body?: string; data?: Record<string, string> }
        | undefined;
      if (msg?.type === "FITAI_PUSH") {
        dispatchPush(msg.title ?? "FITAI", msg.body ?? "", msg.data);
      }
    });
  }

  void getMessagingIfSupported().then((messaging) => {
    if (!messaging) return;
    onMessage(messaging, (payload) => {
      const title = payload.notification?.title ?? payload.data?.title ?? "FITAI";
      const body = payload.notification?.body ?? payload.data?.body ?? "";
      dispatchPush(title, body, payload.data);
    });
  });
}

const getSnapshot = () => true;

export function ForegroundPushListener() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const [achievements, setAchievements] = useState<AchievementNotice[]>([]);
  const routerRef = useRef(router);
  const queryClientRef = useRef(queryClient);
  routerRef.current = router;
  queryClientRef.current = queryClient;

  usePushRegistration();

  const subscribe = useCallback(() => {
    ensureGlobalListeners();
    const navigate = (href: string) => routerRef.current.push(href);
    const celebrate = (notice: AchievementNotice) => {
      setAchievements((current) =>
        current.some(({ id }) => id === notice.id) ? current : [...current, notice],
      );
    };
    activeNavigate = navigate;
    activeCelebrate = celebrate;
    const handler: RefreshFlushHandler = (feedItemIds) => {
      for (const feedItemId of feedItemIds) {
        void queryClientRef.current.invalidateQueries({
          queryKey: socialQueryKeys.comments(feedItemId),
        });
        void queryClientRef.current.invalidateQueries({
          queryKey: socialQueryKeys.threadBootstrap(feedItemId),
        });
      }
      routerRef.current.refresh();
    };
    activeHandlers.add(handler);
    return () => {
      if (activeNavigate === navigate) {
        activeNavigate = null;
      }
      if (activeCelebrate === celebrate) {
        activeCelebrate = null;
      }
      activeHandlers.delete(handler);
    };
  }, []);

  useSyncExternalStore(subscribe, getSnapshot, getSnapshot);

  const notice = achievements[0];
  const dismiss = () => setAchievements((current) => current.slice(1));
  return (
    <>
      <span className="sr-only" role="status">
        {notice ? `${notice.title} ${notice.data?.badgeName || notice.body}` : ""}
      </span>
      {notice ? (
        <AchievementCelebration
          key={notice.id}
          notice={notice}
          onDismiss={dismiss}
          onView={() => {
            dismiss();
            navigateFromPushToast(
              resolveNotificationHref(notice.data) ?? "/profile/badges",
              notice.data,
            );
          }}
        />
      ) : null}
    </>
  );
}
