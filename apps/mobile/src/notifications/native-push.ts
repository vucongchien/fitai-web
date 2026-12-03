import Constants from "expo-constants";
import * as Notifications from "expo-notifications";
import * as SecureStore from "expo-secure-store";

import { PushSession, type PushRegistration } from "./push-session";

export const nativePushConfigured = Constants.expoConfig?.extra?.fitaiNativePush === true;
const key = "fitai.push-registration.v1";
export const pushSession = new PushSession(
  {
    async getToken(ask) {
      const permission = await Notifications.getPermissionsAsync();
      if (!permission.granted && !ask) return;
      await Notifications.setNotificationChannelAsync("default", {
        name: "FITAI notifications",
        importance: Notifications.AndroidImportance.DEFAULT,
      });
      if (!permission.granted && !(await Notifications.requestPermissionsAsync()).granted) return;
      const result = await Notifications.getDevicePushTokenAsync();
      if (result.type !== "android" || typeof result.data !== "string")
        throw new Error("Android push is unavailable.");
      return result.data;
    },
    unregister: () => Notifications.unregisterForNotificationsAsync(),
    clearDisplayed: () => Notifications.dismissAllNotificationsAsync(),
  },
  {
    async read() {
      const value = await SecureStore.getItemAsync(key);
      if (!value) return;
      const record: unknown = JSON.parse(value);
      if (
        !record ||
        typeof record !== "object" ||
        !("userId" in record) ||
        typeof record.userId !== "string" ||
        !("token" in record) ||
        typeof record.token !== "string"
      )
        throw new Error("Saved push registration needs review.");
      return {
        userId: record.userId,
        token: record.token,
        pendingRevoke: "pendingRevoke" in record && record.pendingRevoke === true,
      };
    },
    write: (value: PushRegistration) =>
      SecureStore.setItemAsync(key, JSON.stringify(value), {
        keychainAccessible: SecureStore.WHEN_UNLOCKED_THIS_DEVICE_ONLY,
      }),
    remove: () => SecureStore.deleteItemAsync(key),
  },
);
