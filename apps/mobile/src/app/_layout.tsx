import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { Stack } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { useState } from "react";

import { AuthProvider, useAuth } from "../auth/provider";
import { colors, fonts } from "../ui/primitives";

function Routes() {
  const { status } = useAuth();
  return (
    <Stack
      screenOptions={{
        headerTintColor: colors.ink,
        headerStyle: { backgroundColor: colors.paper },
        headerTitleStyle: { fontFamily: fonts.display, fontSize: 20, fontWeight: "700" },
      }}
    >
      <Stack.Screen name="index" options={{ title: "FITAI" }} />
      <Stack.Protected guard={status === "signed-in"}>
        <Stack.Screen name="onboarding" options={{ title: "Set up your coach" }} />
        <Stack.Screen name="roadmap" options={{ title: "Training plan" }} />
        <Stack.Screen name="schedule" options={{ title: "Your schedule" }} />
        <Stack.Screen name="plan/[planId]" options={{ title: "Planned session" }} />
        <Stack.Screen name="nutrition" options={{ title: "Nutrition" }} />
        <Stack.Screen name="nutrition-history" options={{ title: "Meal history" }} />
        <Stack.Screen name="nutrition-preferences" options={{ title: "Food preferences" }} />
        <Stack.Screen name="progress" options={{ title: "Progress" }} />
        <Stack.Screen name="profile" options={{ title: "Profile" }} />
        <Stack.Screen name="achievements" options={{ title: "Achievements" }} />
        <Stack.Screen name="leaderboard" options={{ title: "Leaderboard" }} />
        <Stack.Screen name="notifications" options={{ title: "Notifications" }} />
        <Stack.Screen
          name="notification-settings"
          options={{ title: "Notification preferences" }}
        />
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
