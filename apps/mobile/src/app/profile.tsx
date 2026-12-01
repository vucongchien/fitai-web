import { useQuery } from "@tanstack/react-query";
import { router } from "expo-router";

import { useAuth, useClients } from "../auth/provider";
import { IdentityForm } from "../profile/identity-form";
import { profileQuery } from "../profile/queries";
import { Action, Body, ErrorMessage, Loading, Screen } from "../ui/primitives";

export default function ProfileScreen() {
  const clients = useClients();
  const { sessionKey } = useAuth();
  const profile = useQuery(profileQuery(clients, sessionKey));
  return (
    <Screen title="Built around you.">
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
          <IdentityForm key={sessionKey} profile={profile.data} />
          <Body>
            {profile.data.weightKg > 0 ? `${profile.data.weightKg} kg` : "Weight not set"} ·{" "}
            {profile.data.heightCm > 0 ? `${profile.data.heightCm} cm` : "Height not set"}
          </Body>
          <Body>
            Goals:{" "}
            {profile.data.goals.length
              ? profile.data.goals.join(", ").replaceAll("_", " ")
              : "Not set"}
          </Body>
          {profile.data.timezone ? <Body>Training time zone: {profile.data.timezone}</Body> : null}
        </>
      ) : (
        <Body>Set up your health profile to personalize your coach.</Body>
      )}
      <Action
        title="Health profile & training preferences"
        onPress={() => router.push("/onboarding")}
      />
      <Action
        title="Measurements & workout history"
        variant="secondary"
        onPress={() => router.push("/progress")}
      />
      <Action
        title="Achievements & FitCoins"
        variant="secondary"
        onPress={() => router.push("/achievements")}
      />
      <Action
        title="Notification preferences"
        variant="secondary"
        onPress={() => router.push("/notification-settings")}
      />
      <Action
        title="Food preferences"
        variant="secondary"
        onPress={() => router.push("/nutrition-preferences")}
      />
    </Screen>
  );
}
