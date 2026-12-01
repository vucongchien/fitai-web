import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { Stack } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { useState } from "react";

import { AuthProvider, useAuth } from "../auth/provider";
import { colors } from "../ui/primitives";

function Routes() {
  const { status } = useAuth();
  return (
    <Stack
      screenOptions={{
        headerTintColor: colors.ink,
        headerStyle: { backgroundColor: colors.paper },
      }}
    >
      <Stack.Screen name="index" options={{ title: "FITAI" }} />
      <Stack.Protected guard={status === "signed-in"}>
        <Stack.Screen name="exercises" options={{ title: "Choose an exercise" }} />
        <Stack.Screen name="workout/[exerciseId]" options={{ title: "Workout" }} />
        <Stack.Screen name="session/[sessionId]" options={{ title: "Live workout" }} />
        <Stack.Screen name="summary/[sessionId]" options={{ title: "Session summary" }} />
      </Stack.Protected>
    </Stack>
  );
}

export default function RootLayout() {
  const [queryClient] = useState(
    () =>
      new QueryClient({
        defaultOptions: {
          queries: { retry: 1, staleTime: 30_000 },
          mutations: { retry: false },
        },
      }),
  );
  return (
    <QueryClientProvider client={queryClient}>
      <AuthProvider>
        <StatusBar style="dark" />
        <Routes />
      </AuthProvider>
    </QueryClientProvider>
  );
}
