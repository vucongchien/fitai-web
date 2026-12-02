import { useQueryClient } from "@tanstack/react-query";
import * as Notifications from "expo-notifications";
import { router } from "expo-router";
import { useEffect } from "react";

import { useAuth } from "../auth/provider";
import { notificationTarget } from "./model";
import { nativePushConfigured, pushSession } from "./native-push";

export function PushBridge() {
  const { userId, sessionKey, accountSignal, clients } = useAuth();
  const cache = useQueryClient();
  useEffect(() => {
    if (!nativePushConfigured || !userId || !accountSignal || !clients) return;
    const api = clients.notifications;
    const controller = new AbortController();
    pushSession.activate(accountSignal);
    Notifications.setNotificationHandler({
      handleNotification: async (notification) => {
        const recipient = notification.request.content.data?.recipientUserId;
        const visible =
          !controller.signal.aborted &&
          !accountSignal.aborted &&
          (!recipient || recipient === userId);
        return {
          shouldPlaySound: false,
          shouldSetBadge: false,
          shouldShowBanner: visible,
          shouldShowList: visible,
        };
      },
    });
    const received = Notifications.addNotificationReceivedListener(() => {
      if (!controller.signal.aborted && !accountSignal.aborted)
        void cache.invalidateQueries({ queryKey: [sessionKey, "notifications"] });
    });
    async function register(rotatedToken?: string) {
      const settings = await api.getNotificationSettings({}, { signal: accountSignal });
      if (settings.userId !== userId || !settings.enablePush || controller.signal.aborted) return;
      await pushSession.enable(userId!, api, accountSignal!, false, rotatedToken);
    }
    function open(response: Notifications.NotificationResponse) {
      if (controller.signal.aborted || accountSignal?.aborted) return;
      const data = response.notification.request.content.data ?? {};
      if (data.recipientUserId && data.recipientUserId !== userId) return;
      const strings = Object.fromEntries(
        Object.entries(data).filter(
          (entry): entry is [string, string] => typeof entry[1] === "string",
        ),
      );
      router.push(notificationTarget(strings) ?? "/notifications");
      Notifications.clearLastNotificationResponse();
    }
    const token = Notifications.addPushTokenListener((value) => {
      if (typeof value.data === "string") void register(value.data).catch(() => undefined);
    });
    const taps = Notifications.addNotificationResponseReceivedListener(open);
    const previous = Notifications.getLastNotificationResponse();
    if (previous) open(previous);
    void register().catch(() => undefined);
    return () => {
      controller.abort();
      Notifications.setNotificationHandler(null);
      received.remove();
      token.remove();
      taps.remove();
    };
  }, [userId, sessionKey, accountSignal, clients, cache]);
  return null;
}
