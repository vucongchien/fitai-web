import { addEventListener, getLinkingURL } from "expo-linking";
import { router } from "expo-router";
import { useEffect, useEffectEvent, useRef, useState } from "react";

import { useAuth } from "../auth/provider";
import { pendingInviteCode } from "./model";

export function PendingInvite() {
  const { status, userId, accountSignal } = useAuth();
  const [pending, setPending] = useState<{ code: string; owner?: AbortSignal }>();
  const initialRead = useRef(false);
  const consumed = useRef<typeof pending>(undefined);
  const receive = useEffectEvent((url: string | null) => {
    const code = pendingInviteCode(url, process.env.EXPO_PUBLIC_ASSET_URL);
    if (code) setPending({ code, owner: status === "signed-in" ? accountSignal : undefined });
  });

  useEffect(() => {
    const subscription = addEventListener("url", ({ url }) => receive(url));
    if (!initialRead.current) {
      initialRead.current = true;
      receive(getLinkingURL());
    }
    return () => subscription.remove();
  }, []);

  useEffect(() => {
    if (!pending || consumed.current === pending || status !== "signed-in" || !userId) return;
    consumed.current = pending;
    if (pending.owner && (pending.owner.aborted || pending.owner !== accountSignal)) return;
    router.navigate({ pathname: "/invite/[code]", params: { code: pending.code } });
  }, [accountSignal, pending, status, userId]);
  return null;
}
