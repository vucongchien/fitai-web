import Constants from "expo-constants";
import * as Crypto from "expo-crypto";
import * as SecureStore from "expo-secure-store";
import * as WebBrowser from "expo-web-browser";

import type { createPublicAuthClient } from "../api/clients";
import type { AuthSession } from "./auth-session";
import { MobileOAuthFlow, type OAuthAttempt, type OAuthAttemptStore } from "./oauth-flow";

const key = "fitai.oauth-attempt.v1";
export const oauthAttempts: OAuthAttemptStore = {
  async read() {
    const value = await SecureStore.getItemAsync(key);
    if (!value) return;
    const record: Partial<OAuthAttempt> = JSON.parse(value);
    if (
      (record.provider !== "google" && record.provider !== "facebook") ||
      typeof record.verifier !== "string" ||
      typeof record.state !== "string" ||
      typeof record.returnUri !== "string" ||
      typeof record.createdAt !== "number" ||
      !Number.isFinite(record.createdAt)
    )
      throw new Error("Saved sign-in is invalid. Start again.");
    return record as OAuthAttempt;
  },
  write: (value) =>
    SecureStore.setItemAsync(key, JSON.stringify(value), {
      keychainAccessible: SecureStore.WHEN_UNLOCKED_THIS_DEVICE_ONLY,
    }),
  remove: () => SecureStore.deleteItemAsync(key),
};
const base64url = (value: string) =>
  value.replaceAll("+", "-").replaceAll("/", "_").replaceAll("=", "");

export function createNativeOAuth(
  api: ReturnType<typeof createPublicAuthClient>,
  session: AuthSession,
) {
  const scheme = Constants.expoConfig?.scheme;
  if (typeof scheme !== "string") throw new Error("App sign-in scheme is missing.");
  return new MobileOAuthFlow({
    api,
    session,
    store: oauthAttempts,
    returnUri: `${scheme}://oauth-return`,
    async proof() {
      const bytes = await Crypto.getRandomBytesAsync(32);
      const verifier = base64url(btoa(String.fromCharCode(...bytes)));
      const challenge = base64url(
        await Crypto.digestStringAsync(Crypto.CryptoDigestAlgorithm.SHA256, verifier, {
          encoding: Crypto.CryptoEncoding.BASE64,
        }),
      );
      return { verifier, challenge };
    },
    open: (url, returnUri) => WebBrowser.openAuthSessionAsync(url, returnUri),
  });
}
