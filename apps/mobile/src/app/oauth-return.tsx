import { useLinkingURL } from "expo-linking";
import { router } from "expo-router";
import { useEffect, useState } from "react";

import { useAuth } from "../auth/provider";
import { Action, ErrorMessage, Loading, Screen } from "../ui/primitives";

export default function OAuthReturnScreen() {
  const { status, finishProviderLogin } = useAuth();
  const url = useLinkingURL();
  const [error, setError] = useState("");
  useEffect(() => {
    if (status !== "signed-out" || !url) return;
    void finishProviderLogin(url).catch(() =>
      setError("Could not finish sign-in. Please start a new sign-in."),
    );
  }, [status, finishProviderLogin, url]);
  return (
    <Screen title="Finishing sign-in">
      {error ? <ErrorMessage>{error}</ErrorMessage> : <Loading label="Checking your sign-in…" />}
      <Action title="Back to log in" onPress={() => router.replace("/sign-in")} />
    </Screen>
  );
}
