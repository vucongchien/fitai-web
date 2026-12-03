import { create } from "@bufbuild/protobuf";
import { GetActiveWorkoutSessionResponseSchema } from "@fitai/contracts/contracts/core/workout_execution/v1/message/workout_execution_messages_pb";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { router } from "expo-router";

import { mobileKeys } from "../api/query-keys";
import { useAccountWrite } from "../api/use-account-write";
import { useAuth, useClients } from "../auth/provider";
import { Action, Body, ErrorMessage } from "../ui/primitives";
import { startPlan } from "./start-plan";

export function StartPlanButton({ planId }: { planId: string }) {
  const clients = useClients();
  const { userId, accountSignal, sessionKey } = useAuth();
  const write = useAccountWrite();
  const cache = useQueryClient();
  const active = useQuery({
    queryKey: mobileKeys.activeWorkout(sessionKey),
    queryFn: ({ signal }) => clients.workouts.getActiveWorkoutSession({}, { signal }),
    staleTime: 0,
  });
  function begin() {
    if (!userId || !accountSignal) return;
    void write.run(
      () => startPlan({ clients, userId, planId, signal: accountSignal }),
      (result) => {
        void cache.invalidateQueries({ queryKey: mobileKeys.activeWorkout(sessionKey) });
        if (result.kind === "other-running") {
          cache.setQueryData(
            [sessionKey, "active-workout"],
            create(GetActiveWorkoutSessionResponseSchema, { session: result.session }),
          );
          return;
        }
        router.replace({
          pathname: "/session/[sessionId]",
          params: { sessionId: result.session.sessionId },
        });
      },
    );
  }
  return (
    <>
      {active.data?.session && active.data.session.planId !== planId ? (
        <Body>Another workout is running. Finish or stop it before beginning this plan.</Body>
      ) : null}
      {write.error ? <ErrorMessage>{write.error}</ErrorMessage> : null}
      {active.data?.session ? (
        <Action
          title="Resume running workout"
          disabled={write.pending || active.isFetching || active.isError}
          onPress={() => {
            const sessionId = active.data?.session?.sessionId;
            if (sessionId && !accountSignal?.aborted)
              router.replace({ pathname: "/session/[sessionId]", params: { sessionId } });
          }}
        />
      ) : (
        <Action
          title={write.pending ? "Starting workout…" : "Begin session"}
          disabled={write.locked || active.isPending || active.isError || active.isFetching}
          onPress={begin}
        />
      )}
      {active.isError ? <ErrorMessage>Could not check for a running workout.</ErrorMessage> : null}
      <Action
        title="Check running workout"
        variant="secondary"
        disabled={write.pending || active.isFetching}
        onPress={() => {
          void active.refetch();
        }}
      />
    </>
  );
}
