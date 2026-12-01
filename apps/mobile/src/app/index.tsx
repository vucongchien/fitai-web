import { router } from "expo-router";
import { useState } from "react";

import { useAuth } from "../auth/provider";
import { CoachStatus } from "../profile/coach-status";
import { Action, Body, ErrorMessage, Field, Loading, Screen } from "../ui/primitives";
import { ActiveWorkout } from "../workout/active-workout";

export default function EntryScreen() {
  const auth = useAuth();
  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [pending, setPending] = useState(false);
  const [loggingOut, setLoggingOut] = useState<number>();
  const [error, setError] = useState("");

  async function login() {
    setPending(true);
    setError("");
    try {
      await auth.signIn(identifier, password);
      setPassword("");
    } catch {
      setError("Could not sign in. Check your account details and connection, then try again.");
    } finally {
      setPending(false);
    }
  }

  async function logout() {
    setLoggingOut(auth.generation);
    try {
      await auth.logOut();
    } catch {
      // AuthSession publishes local cleanup and remote revocation failures.
    } finally {
      setLoggingOut(undefined);
    }
  }

  if (auth.status === "loading")
    return (
      <Screen title="Welcome back">
        <Loading label="Checking your session…" />
      </Screen>
    );
  if (auth.status === "error")
    return (
      <Screen title={auth.retryAction === "logout" ? "Finish signing out" : "Connection needed"}>
        <ErrorMessage>{auth.error}</ErrorMessage>
        {auth.clients ? (
          <Action
            title={auth.retryAction === "logout" ? "Retry sign out" : "Retry connection"}
            onPress={() => {
              void auth.retry().catch(() => undefined);
            }}
          />
        ) : null}
      </Screen>
    );
  if (auth.status === "signed-in")
    return (
      <Screen title="Today">
        <Body>Continue your workout or choose your next exercise.</Body>
        <ActiveWorkout />
        <CoachStatus />
        <Action
          title="Your schedule"
          variant="secondary"
          onPress={() => router.push("/schedule")}
        />
        <Action title="Choose an exercise" onPress={() => router.push("/exercises")} />
        <Action title="Nutrition" variant="secondary" onPress={() => router.push("/nutrition")} />
        <Action title="Progress" variant="secondary" onPress={() => router.push("/progress")} />
        <Action title="Profile" variant="secondary" onPress={() => router.push("/profile")} />
        <Action
          title="Notifications"
          variant="secondary"
          onPress={() => router.push("/notifications")}
        />
        {error ? <ErrorMessage>{error}</ErrorMessage> : null}
        <Action
          title={loggingOut === auth.generation ? "Signing out…" : "Sign out"}
          disabled={loggingOut === auth.generation}
          onPress={() => {
            void logout();
          }}
        />
      </Screen>
    );
  return (
    <Screen title="Train with a clear next step.">
      <Body>Sign in to your FITAI account to use your exercises and save your training.</Body>
      <Field
        label="Email or phone number"
        autoCapitalize="none"
        autoCorrect={false}
        autoComplete="username"
        textContentType="username"
        value={identifier}
        onChangeText={setIdentifier}
      />
      <Field
        label="Password"
        secureTextEntry
        autoComplete="current-password"
        textContentType="password"
        value={password}
        onChangeText={setPassword}
      />
      {error || auth.error ? <ErrorMessage>{error || auth.error}</ErrorMessage> : null}
      <Action
        title={pending ? "Signing in…" : "Sign in"}
        disabled={pending || !identifier.trim() || !password}
        onPress={() => {
          void login();
        }}
      />
    </Screen>
  );
}
