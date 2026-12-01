import * as SecureStore from "expo-secure-store";

import type { TokenStore } from "./auth-session";

const REFRESH_TOKEN_KEY = "fitai.refresh-token";

export const secureTokenStore: TokenStore = {
  read: () => SecureStore.getItemAsync(REFRESH_TOKEN_KEY),
  write: (token) =>
    SecureStore.setItemAsync(REFRESH_TOKEN_KEY, token, {
      keychainAccessible: SecureStore.WHEN_UNLOCKED_THIS_DEVICE_ONLY,
    }),
  remove: () => SecureStore.deleteItemAsync(REFRESH_TOKEN_KEY),
};
