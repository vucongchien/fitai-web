import { useQuery } from "@tanstack/react-query";
import { useLocalSearchParams } from "expo-router";

import { useAuth, useClients } from "../auth/provider";
import { OnboardingFlow } from "../onboarding/flow";
import { profileQuery } from "../profile/queries";
import { Action, ErrorMessage, Loading, Screen } from "../ui/primitives";

export default function OnboardingScreen() {
  const clients = useClients();
  const { sessionKey } = useAuth();
  const { reload } = useLocalSearchParams<{ reload?: string }>();
  const profile = useQuery(profileQuery(clients, sessionKey));
  if (profile.isPending)
    return (
      <Screen title="Set up your coach">
        <Loading label="Loading your saved answers…" />
      </Screen>
    );
  if (profile.isError)
    return (
      <Screen title="Set up your coach">
        <ErrorMessage>Your saved profile could not be loaded.</ErrorMessage>
        <Action
          title="Retry"
          onPress={() => {
            void profile.refetch();
          }}
        />
      </Screen>
    );
  return <OnboardingFlow key={`${sessionKey}:${reload ?? "initial"}`} profile={profile.data} />;
}
