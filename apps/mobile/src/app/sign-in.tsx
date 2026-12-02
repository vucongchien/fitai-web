import { router } from "expo-router";
import { Eye, EyeOff } from "lucide-react-native";
import { useState } from "react";
import { View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { useAuth } from "../auth/provider";
import { Brand, IconButton } from "../ui/navigation";
import { Action, Body, ErrorMessage, Field, Loading, Screen } from "../ui/primitives";

export default function EntryScreen() {
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: "white" }} edges={["top"]}>
      <SignInForm />
    </SafeAreaView>
  );
}

function SignInForm() {
  const auth = useAuth();
  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [pending, setPending] = useState(false);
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

  async function providerLogin(provider: "google" | "facebook") {
    if (pending) return;
    setPending(true);
    setError("");
    try {
      await auth.signInWithProvider(provider);
    } catch {
      setError("Could not finish provider sign-in. Please try again.");
    } finally {
      setPending(false);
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
  return (
    <Screen
      title="Log in"
      beforeTitle={
        <View style={{ gap: 24, paddingTop: 24 }}>
          <Brand />
        </View>
      }
    >
      <Body>Your training plan, daily menu and progress, together.</Body>
      {process.env.EXPO_PUBLIC_ENABLE_OAUTH === "1" ? (
        <>
          <Action
            title="Continue with Google"
            variant="secondary"
            disabled={pending}
            onPress={() => {
              void providerLogin("google");
            }}
          />
          <Action
            title="Continue with Facebook"
            variant="secondary"
            disabled={pending}
            onPress={() => {
              void providerLogin("facebook");
            }}
          />
        </>
      ) : null}
      <Field
        label="Email or phone"
        placeholder="name@example.com or 09..."
        editable={!pending}
        autoCapitalize="none"
        autoCorrect={false}
        autoComplete="username"
        textContentType="username"
        value={identifier}
        onChangeText={setIdentifier}
      />
      <Field
        label="Password"
        placeholder="Enter your password"
        editable={!pending}
        secureTextEntry={!showPassword}
        autoCapitalize="none"
        autoCorrect={false}
        trailing={
          <IconButton
            label={showPassword ? "Hide password" : "Show password"}
            icon={showPassword ? EyeOff : Eye}
            onPress={() => setShowPassword(!showPassword)}
          />
        }
        autoComplete="current-password"
        textContentType="password"
        value={password}
        onChangeText={setPassword}
      />
      {error || auth.error ? <ErrorMessage>{error || auth.error}</ErrorMessage> : null}
      <Action
        title={pending ? "Logging in…" : "Log in"}
        disabled={pending || !identifier.trim() || !password}
        onPress={() => {
          void login();
        }}
      />
      <Action
        title="Create an account"
        variant="secondary"
        disabled={pending}
        onPress={() => router.push("/register")}
      />
      <Action
        title="Forgot password?"
        variant="secondary"
        disabled={pending}
        onPress={() => router.push("/forgot-password")}
      />
    </Screen>
  );
}
