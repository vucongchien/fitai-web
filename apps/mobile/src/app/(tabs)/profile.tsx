import { useQuery } from "@tanstack/react-query";
import { Image } from "expo-image";
import {
  Bell,
  HeartPulse,
  Salad,
  ShieldCheck,
  TrendingUp,
  Trophy,
  UserRound,
  UsersRound,
} from "lucide-react-native";
import { useState } from "react";
import { StyleSheet, Text, View } from "react-native";

import { useAuth, useClients } from "../../auth/provider";
import { IdentityForm } from "../../profile/identity-form";
import { profileQuery } from "../../profile/queries";
import { NavigationRow } from "../../ui/navigation";
import {
  Action,
  Body,
  colors,
  ErrorMessage,
  fonts,
  Loading,
  Screen,
  SectionHeading,
  styles,
} from "../../ui/primitives";

export default function ProfileScreen() {
  const clients = useClients();
  const auth = useAuth();
  const { sessionKey } = auth;
  const [editing, setEditing] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);
  const [signOutError, setSignOutError] = useState("");
  const profile = useQuery(profileQuery(clients, sessionKey));
  return (
    <Screen title="Profile">
      {profile.isPending ? (
        <Loading label="Loading your profile…" />
      ) : profile.isError ? (
        <>
          <ErrorMessage>Could not load your profile.</ErrorMessage>
          <Action
            title="Retry profile"
            onPress={() => {
              void profile.refetch();
            }}
          />
        </>
      ) : profile.data ? (
        <>
          <View style={profileStyles.identity}>
            <View style={profileStyles.avatar}>
              {profile.data.avatarUrl.startsWith("https://") ? (
                <Image
                  source={{ uri: profile.data.avatarUrl }}
                  style={{ width: 64, height: 64, borderRadius: 32 }}
                  contentFit="cover"
                  cachePolicy="none"
                />
              ) : (
                <UserRound color={colors.blue} size={30} />
              )}
            </View>
            <View style={{ flex: 1, gap: 4 }}>
              <Text style={profileStyles.name}>{profile.data.fullName || "Your profile"}</Text>
              <Body>{profile.data.timezone || "Training profile"}</Body>
            </View>
          </View>
          {editing ? (
            <>
              <IdentityForm key={sessionKey} profile={profile.data} />
              <Action
                title="Close profile editor"
                variant="secondary"
                onPress={() => setEditing(false)}
              />
            </>
          ) : (
            <Action title="Edit profile" variant="secondary" onPress={() => setEditing(true)} />
          )}
          <View style={{ gap: 6 }}>
            <Body>
              {profile.data.weightKg > 0 ? `${profile.data.weightKg} kg` : "Weight not set"} ·{" "}
              {profile.data.heightCm > 0 ? `${profile.data.heightCm} cm` : "Height not set"}
            </Body>
            <Body>
              Goals:{" "}
              {profile.data.goals.length
                ? profile.data.goals.join(", ").toLowerCase().replaceAll("_", " ")
                : "Not set"}
            </Body>
          </View>
        </>
      ) : (
        <Body>Set up your health profile to personalize your coach.</Body>
      )}
      <View style={styles.field}>
        <SectionHeading title="Training & progress" />
        <NavigationRow
          title="Health profile"
          description="Goals, availability and training preferences"
          icon={HeartPulse}
          href="/onboarding"
        />
        <NavigationRow
          title="Progress"
          description="Measurements and workout history"
          icon={TrendingUp}
          href="/progress"
        />
        <NavigationRow title="Personal records" icon={Trophy} href="/personal-records" />
        <NavigationRow title="Achievements & FitCoins" icon={Trophy} href="/achievements" />
        <NavigationRow title="Friends" icon={UsersRound} href="/friends" />
      </View>
      <View style={styles.field}>
        <SectionHeading title="Settings" />
        <NavigationRow title="Notification preferences" icon={Bell} href="/notification-settings" />
        <NavigationRow title="Injury history" icon={HeartPulse} href="/injuries" />
        <NavigationRow title="Change password" icon={ShieldCheck} href="/change-password" />
        <NavigationRow title="Food preferences" icon={Salad} href="/nutrition-preferences" />
      </View>
      {signOutError ? <ErrorMessage>{signOutError}</ErrorMessage> : null}
      <Action
        title={loggingOut ? "Signing out…" : "Sign out"}
        variant="secondary"
        disabled={loggingOut}
        onPress={() => {
          setSignOutError("");
          setLoggingOut(true);
          void auth
            .logOut()
            .catch((cause) =>
              setSignOutError(
                cause instanceof Error ? cause.message : "Could not sign out. Try again.",
              ),
            )
            .finally(() => setLoggingOut(false));
        }}
      />
    </Screen>
  );
}

const profileStyles = StyleSheet.create({
  identity: { flexDirection: "row", gap: 16, alignItems: "center", paddingVertical: 8 },
  avatar: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: colors.blueSoft,
    alignItems: "center",
    justifyContent: "center",
  },
  name: {
    fontFamily: fonts.display,
    fontSize: 24,
    lineHeight: 30,
    fontWeight: "700",
    color: colors.ink,
  },
});
