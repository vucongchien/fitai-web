import { Code, ConnectError } from "@connectrpc/connect";
import type { SuggestAdHocSessionResponse } from "@fitai/contracts/contracts/core/coaching/v1/message/coaching_messages_pb";
import { router } from "expo-router";
import { useState } from "react";

import { useAccountWrite } from "../api/use-account-write";
import { useAuth, useClients } from "../auth/provider";
import { Prescription } from "../profile/prescription";
import { Action, Body, ErrorMessage, Field, Screen } from "../ui/primitives";
import { confirmedAdhocPlan } from "../workout/adhoc-model";

export default function CoachWorkout() {
  const clients = useClients();
  const { userId } = useAuth();
  const write = useAccountWrite();
  const [prompt, setPrompt] = useState("");
  const [minutes, setMinutes] = useState("30");
  const [proposal, setProposal] = useState<SuggestAdHocSessionResponse>();
  const [error, setError] = useState("");
  function suggest() {
    const durationMinutes = Number(minutes);
    if (
      !prompt.trim() ||
      !/^\d+$/.test(minutes) ||
      !Number.isSafeInteger(durationMinutes) ||
      durationMinutes < 1 ||
      durationMinutes > 2147483647
    ) {
      setError("Describe the workout and enter a positive number of minutes.");
      return;
    }
    setError("");
    void write.run(async (signal) => {
      const result = await clients.coaching.suggestAdHocSession(
        { hint: { freeText: prompt.trim(), durationMinutes } },
        { signal, timeoutMs: 120_000 },
      );
      if (!result.prescription?.mainExercises.length)
        throw new ConnectError("The coach did not return a workout to review.", Code.Unknown);
      return result;
    }, setProposal);
  }
  return (
    <Screen title="Ask your coach">
      <Field
        label="What would you like to train?"
        multiline
        value={prompt}
        editable={!write.locked}
        onChangeText={(value) => {
          setPrompt(value);
          setProposal(undefined);
        }}
      />
      <Field
        label="Available minutes"
        value={minutes}
        keyboardType="number-pad"
        editable={!write.locked}
        onChangeText={(value) => {
          setMinutes(value);
          setProposal(undefined);
        }}
      />
      <Action
        title={write.pending ? "Working…" : "Suggest a workout"}
        disabled={write.locked}
        onPress={suggest}
      />
      {error || write.error ? <ErrorMessage>{error || write.error}</ErrorMessage> : null}
      {proposal ? (
        <>
          {proposal.reasoning ? <Body>{proposal.reasoning}</Body> : null}
          <Prescription prescription={proposal.prescription} />
          <Action
            title="Save & review this workout"
            disabled={write.locked}
            onPress={() => {
              void write.run(
                async (signal) =>
                  confirmedAdhocPlan(
                    await clients.coaching.createAdhocSessionPlan(
                      { prescription: proposal.prescription },
                      { signal },
                    ),
                    userId,
                  ),
                (plan) =>
                  router.replace({
                    pathname: "/plan/[planId]",
                    params: { planId: plan.sessionPlanId },
                  }),
              );
            }}
          />
        </>
      ) : null}
      {write.uncertain ? (
        <Body>The result is uncertain. Check your workouts before requesting another copy.</Body>
      ) : null}
    </Screen>
  );
}
