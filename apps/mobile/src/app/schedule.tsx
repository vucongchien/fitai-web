import { Code, ConnectError } from "@connectrpc/connect";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { router } from "expo-router";
import { useState } from "react";

import { mobileKeys } from "../api/query-keys";
import { optionalResult } from "../api/read-result";
import { useAccountWrite } from "../api/use-account-write";
import { useAuth, useClients } from "../auth/provider";
import { CoachCheckIn } from "../profile/check-in";
import { Action, Body, ErrorMessage, Field, Loading, Screen } from "../ui/primitives";

export default function ScheduleScreen() {
  const clients = useClients();
  const { sessionKey, userId } = useAuth();
  const cache = useQueryClient();
  const write = useAccountWrite();
  const [reason, setReason] = useState("");
  const [sent, setSent] = useState(false);
  const plan = useQuery({
    queryKey: mobileKeys.roadmapDetail(sessionKey),
    queryFn: ({ signal }) =>
      optionalResult(() => clients.coaching.getActiveRoadmap({}, { signal })),
  });
  function regenerate() {
    const roadmapId = plan.data?.roadmap?.roadmapId;
    if (!roadmapId) return;
    void write.run(
      async (signal) => {
        const response = await clients.coaching.regenerateSchedule(
          { roadmapId, reason: reason.trim() },
          { signal, timeoutMs: 90_000 },
        );
        if (!response.roadmap || response.roadmap.userId !== userId)
          throw new ConnectError("The schedule request was not confirmed.", Code.Unknown);
        return response;
      },
      () => {
        setSent(true);
        void cache.invalidateQueries({ queryKey: mobileKeys.activeRoadmap(sessionKey) });
        void cache.invalidateQueries({ queryKey: [sessionKey, "session-plan"] });
      },
    );
  }
  return (
    <Screen title="Make room to move.">
      <Body>
        Your coach uses your saved availability and health profile to place upcoming sessions.
      </Body>
      <Action title="View upcoming sessions" onPress={() => router.push("/roadmap")} />
      <Action
        title="Edit availability & preferences"
        variant="secondary"
        onPress={() => router.push("/onboarding")}
      />
      <CoachCheckIn />
      {plan.isPending ? (
        <Loading label="Loading your schedule…" />
      ) : plan.isError ? (
        <>
          <ErrorMessage>Could not load your schedule.</ErrorMessage>
          <Action
            title="Retry schedule"
            onPress={() => {
              void plan.refetch();
            }}
          />
        </>
      ) : plan.data?.roadmap ? (
        <>
          <Body>
            Ask your coach to rebuild upcoming sessions around your current preferences. Sessions
            already started are retained.
          </Body>
          <Field
            label="Reason for updating the schedule"
            value={reason}
            onChangeText={setReason}
            editable={!write.locked}
            maxLength={64}
            multiline
          />
          <Action
            title={write.pending ? "Requesting schedule update…" : "Request schedule update"}
            disabled={write.locked || sent}
            onPress={regenerate}
          />
          {sent ? (
            <Body>
              Schedule request received. The coach may finish the update in the background. Reload
              your plan to check the latest sessions.
            </Body>
          ) : null}
        </>
      ) : (
        <Body>Complete your coach setup to create a schedule.</Body>
      )}
      {write.error ? <ErrorMessage>{write.error}</ErrorMessage> : null}
      <Action
        title="Reload schedule"
        variant="secondary"
        disabled={plan.isFetching}
        onPress={() => {
          void plan.refetch();
        }}
      />
    </Screen>
  );
}
