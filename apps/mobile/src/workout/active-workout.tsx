import { useQuery } from "@tanstack/react-query";
import { router } from "expo-router";

import { mobileKeys } from "../api/query-keys";
import { useAuth, useClients } from "../auth/provider";
import { Action, ErrorMessage, Loading } from "../ui/primitives";

export function ActiveWorkout() {
  const clients = useClients();
  const { sessionKey } = useAuth();
  const active = useQuery({
    queryKey: mobileKeys.activeWorkout(sessionKey),
    queryFn: ({ signal }) => clients.workouts.getActiveWorkoutSession({}, { signal }),
    staleTime: 0,
  });
  if (active.isPending) return <Loading label="Checking for a running workout…" />;
  if (active.isError)
    return (
      <>
        <ErrorMessage>Your running workout could not be checked.</ErrorMessage>
        <Action
          title="Check again"
          variant="secondary"
          onPress={() => {
            void active.refetch();
          }}
        />
      </>
    );
  const session = active.data.session;
  if (!session) return null;
  return (
    <Action
      title="Resume running workout"
      onPress={() =>
        router.push({ pathname: "/session/[sessionId]", params: { sessionId: session.sessionId } })
      }
    />
  );
}
