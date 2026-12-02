import { useEffect, useState } from "react";

import { useAuth, useClients } from "../auth/provider";
import { Action, Body, ErrorMessage } from "../ui/primitives";
import { nativePushConfigured, pushSession } from "./native-push";

export function PushSettings({ enabled }: { enabled: boolean }) {
  const clients = useClients();
  const { userId, accountSignal } = useAuth();
  const [pending, setPending] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [scope] = useState(() => new AbortController());
  useEffect(() => () => scope.abort(), [scope]);
  async function enable() {
    if (!userId || !accountSignal || pending) return;
    setPending(true);
    setError("");
    try {
      pushSession.activate(accountSignal);
      const registered = await pushSession.enable(
        userId,
        clients.notifications,
        accountSignal,
        true,
      );
      if (!scope.signal.aborted && !accountSignal.aborted)
        setMessage(
          registered
            ? "Notifications enabled on this phone."
            : "Allow notifications in Android settings to receive push alerts.",
        );
    } catch (cause) {
      if (!scope.signal.aborted && !accountSignal.aborted)
        setError(cause instanceof Error ? cause.message : "Push registration failed.");
    } finally {
      if (!scope.signal.aborted && !accountSignal.aborted) setPending(false);
    }
  }
  if (!nativePushConfigured)
    return <Body>Push is not available in this build. Your in-app inbox remains available.</Body>;
  return (
    <>
      <Action
        title={pending ? "Registering this phone…" : "Enable notifications on this phone"}
        variant="secondary"
        disabled={!enabled || pending}
        onPress={() => {
          void enable();
        }}
      />
      {!enabled ? (
        <Body>Save push notifications as enabled above before registering this phone.</Body>
      ) : null}
      {message ? <Body>{message}</Body> : null}
      {error ? <ErrorMessage>{error}</ErrorMessage> : null}
    </>
  );
}
