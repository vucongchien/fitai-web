import { useLinkingURL } from "expo-linking";
import { router } from "expo-router";
import * as SecureStore from "expo-secure-store";
import { useEffect } from "react";

import { useAuth } from "../auth/provider";
import { inviteCode, pendingInviteCode } from "./model";

const key = "fitai.pending-invite.v1";
export function PendingInvite() {
  const url = useLinkingURL();
  const { status } = useAuth();
  useEffect(() => {
    const controller = new AbortController();
    async function restore() {
      const code = pendingInviteCode(url, process.env.EXPO_PUBLIC_ASSET_URL);
      if (code) await SecureStore.setItemAsync(key, code);
      if (status !== "signed-in" || controller.signal.aborted) return;
      const saved = await SecureStore.getItemAsync(key);
      if (!saved || controller.signal.aborted) return;
      const valid = inviteCode(saved);
      await SecureStore.deleteItemAsync(key);
      if (!controller.signal.aborted)
        router.navigate({ pathname: "/invite/[code]", params: { code: valid } });
    }
    void restore().catch(() => undefined);
    return () => controller.abort();
  }, [url, status]);
  return null;
}
