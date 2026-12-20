import { SessionPlanStatus } from "@fitai/contracts/contracts/core/coaching/v1/message/coaching_messages_pb";
import { useQuery } from "@tanstack/react-query";
import { useLocalSearchParams } from "expo-router";

import { useAuth, useClients } from "../../auth/provider";
import { Prescription } from "../../profile/prescription";
import { Action, Body, ErrorMessage, Loading, Screen } from "../../ui/primitives";
import { StartPlanButton } from "../../workout/start-plan-button";

export default function SessionPlanScreen() {
  const { planId } = useLocalSearchParams<{ planId: string }>();
  const clients = useClients();
  const { userId, sessionKey } = useAuth();
  const result = useQuery({
    queryKey: [sessionKey, "session-plan", planId],
    staleTime: 0,
    queryFn: async ({ signal }) => {
      const response = await clients.coaching.getSessionPlan({ sessionPlanId: planId }, { signal });
      if (
        response.sessionPlan &&
        (response.sessionPlan.userId !== userId || response.sessionPlan.sessionPlanId !== planId)
      )
        throw new Error("Session plan does not match your account.");
      return response;
    },
  });
  const plan = result.data?.sessionPlan;
  return (
    <Screen title="Your next session.">
      {result.isPending ? (
        <Loading label="Loading your session plan…" />
      ) : result.isError ? (
        <>
          <ErrorMessage>This session plan could not be loaded.</ErrorMessage>
          <Action
            title="Reload session plan"
            onPress={() => {
              void result.refetch();
            }}
          />
        </>
      ) : !plan ? (
        <Body>This session plan is unavailable.</Body>
      ) : (
        <>
          <Body>
            {plan.scheduledDate
              ? `${plan.scheduledDate.day}/${plan.scheduledDate.month}/${plan.scheduledDate.year}`
              : "Date pending"}{" "}
            {plan.slotTime && `· ${plan.slotTime}`}
            {plan.estimatedDurationMinutes > 0 && ` · ${plan.estimatedDurationMinutes} min`}
          </Body>
          <Body>
            {SessionPlanStatus[plan.status]?.toLowerCase().replaceAll("_", " ")} ·{" "}
            {plan.targetMuscleGroups.join(", ")}
          </Body>
          {plan.reasoning ? <Body>{plan.reasoning}</Body> : null}
          <Prescription prescription={plan.prescription} />
          {plan.status === SessionPlanStatus.PENDING ? (
            <StartPlanButton key={`${sessionKey}:${planId}`} planId={planId} />
          ) : (
            <Body>
              This planned session is no longer pending. Check your running workout from home.
            </Body>
          )}
        </>
      )}
    </Screen>
  );
}
