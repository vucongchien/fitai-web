import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { Stack } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { useState } from "react";

import { PendingInvite } from "../arena/pending-invite";
import { AuthProvider, useAuth } from "../auth/provider";
import { PushBridge } from "../notifications/push-bridge";
import { Brand, HeaderActions } from "../ui/navigation";
import { colors, fonts } from "../ui/primitives";

function Routes() {
  const { status } = useAuth();
  return (
    <Stack
      screenOptions={{
        headerTintColor: colors.ink,
        headerStyle: { backgroundColor: colors.surface },
        headerShadowVisible: false,
        headerTitleAlign: "center",
        headerTitleStyle: { fontFamily: fonts.body, fontSize: 17, fontWeight: "600" },
        contentStyle: { backgroundColor: colors.paper },
      }}
    >
      <Stack.Protected guard={status !== "signed-in"}>
        <Stack.Screen name="sign-in" options={{ headerShown: false }} />
        <Stack.Screen name="oauth-return" options={{ title: "Sign in" }} />
        <Stack.Screen name="register" options={{ title: "Create account" }} />
        <Stack.Screen name="forgot-password" options={{ title: "Reset password" }} />
      </Stack.Protected>
      <Stack.Protected guard={status === "signed-in"}>
        <Stack.Screen
          name="(tabs)"
          options={{
            headerTitleAlign: "left",
            headerTitle: () => <Brand />,
            headerRight: () => <HeaderActions />,
          }}
        />
        <Stack.Screen name="arena" options={{ title: "Arena" }} />
        <Stack.Screen name="match/[matchId]" options={{ title: "Arena match" }} />
        <Stack.Screen name="invite/[code]" options={{ title: "Friend invite" }} />
        <Stack.Screen name="adhoc-ai" options={{ title: "Ask your coach" }} />
        <Stack.Screen name="adhoc" options={{ title: "Build a workout" }} />
        <Stack.Screen name="injuries" options={{ title: "Injury history" }} />
        <Stack.Screen name="change-password" options={{ title: "Account security" }} />
        <Stack.Screen name="onboarding" options={{ title: "Set up your coach" }} />
        <Stack.Screen name="schedule" options={{ title: "Your schedule" }} />
        <Stack.Screen name="plan/[planId]" options={{ title: "Planned session" }} />
        <Stack.Screen name="nutrition-history" options={{ title: "Meal history" }} />
        <Stack.Screen name="meal/[slot]" options={{ title: "Nutrition" }} />
        <Stack.Screen name="nutrition-preferences" options={{ title: "Food preferences" }} />
        <Stack.Screen name="progress" options={{ title: "Progress" }} />
        <Stack.Screen name="personal-records" options={{ title: "Personal records" }} />
        <Stack.Screen name="achievements" options={{ title: "Achievements" }} />
        <Stack.Screen name="leaderboard" options={{ title: "Leaderboard" }} />
        <Stack.Screen name="community-compose" options={{ title: "New post" }} />
        <Stack.Screen name="community-search" options={{ title: "Search community" }} />
        <Stack.Screen name="post/[postId]" options={{ title: "Conversation" }} />
        <Stack.Screen name="person/[userId]" options={{ title: "Member profile" }} />
        <Stack.Screen name="friends" options={{ title: "Connections" }} />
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
        <PendingInvite />
        <PushBridge />
      </AuthProvider>
    </QueryClientProvider>
  );
}
