import { Code, ConnectError } from "@connectrpc/connect";
import { RoadmapGenerationStatus } from "@fitai/contracts/contracts/core/coaching/v1/message/coaching_messages_pb";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { router } from "expo-router";
import { useRef, useState } from "react";
import { Text, View } from "react-native";

import { optionalResult } from "../api/read-result";
import { useAuth, useClients } from "../auth/provider";
import { Action, Body, ErrorMessage, Loading, styles } from "../ui/primitives";
import { profileQuery } from "./queries";

const running = (status: RoadmapGenerationStatus | undefined) =>
  status === RoadmapGenerationStatus.QUEUED || status === RoadmapGenerationStatus.RUNNING;

export function CoachStatus() {
  const clients = useClients();
  const { sessionKey, accountSignal } = useAuth();
  const cache = useQueryClient();
  const profile = useQuery(profileQuery(clients, sessionKey));
  const generation = useQuery({
    queryKey: [sessionKey, "generation"],
    queryFn: ({ signal }) =>
      optionalResult(() => clients.coaching.getRoadmapGeneration({}, { signal })),
    refetchInterval: (query) => (running(query.state.data?.generation?.status) ? 3_000 : false),
  });
  const current = generation.data?.generation;
  const roadmap = useQuery({
    queryKey: [sessionKey, "active-roadmap", current?.roadmapId ?? "latest"],
    queryFn: ({ signal }) =>
      optionalResult(() => clients.coaching.getActiveRoadmap({}, { signal })),
    refetchInterval: running(current?.status) ? 3_000 : false,
  });
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const busy = useRef(false);

  function refresh() {
    void cache.invalidateQueries({ queryKey: [sessionKey, "generation"] });
    void cache.invalidateQueries({ queryKey: [sessionKey, "active-roadmap"] });
  }

  async function changePlan(action: "start" | "cancel") {
    if (busy.current || accountSignal?.aborted) return;
    busy.current = true;
    setPending(true);
    setError("");
    try {
      if (action === "cancel") {
        if (current)
          await clients.coaching.cancelRoadmapGeneration(
            { generationId: current.generationId },
            { signal: accountSignal },
          );
      } else await clients.coaching.startRoadmapGeneration({}, { signal: accountSignal });
    } catch (cause) {
      if (!accountSignal?.aborted && ConnectError.from(cause).code !== Code.AlreadyExists)
        setError(
          "The request could not be confirmed. Check the current status before trying again.",
        );
    } finally {
      if (!accountSignal?.aborted) {
        setPending(false);
        refresh();
      }
      busy.current = false;
    }
  }

  if (profile.isPending) return <Loading label="Loading your profile…" />;
  if (profile.isError)
    return (
      <View style={styles.field}>
        <ErrorMessage>Your profile could not be loaded.</ErrorMessage>
        <Action
          title="Reload profile"
          variant="secondary"
          onPress={() => {
            void profile.refetch();
          }}
        />
      </View>
    );
  if (!profile.data?.onboardingFinishedAt || profile.data.missingFields.length)
    return (
      <View style={styles.row}>
        <Text style={styles.rowTitle}>
          {profile.data?.fullName ? `Welcome, ${profile.data.fullName}` : "Set up your coach"}
        </Text>
        <Body>
          {profile.data?.missingFields.length
            ? `Your coach still needs: ${profile.data.missingFields.map((value) => value.replaceAll("_", " ")).join(", ")}.`
            : "Choose your goals, available time and safety constraints to prepare your plan."}
        </Body>
        <Action title="Continue coach setup" onPress={() => router.push("/onboarding")} />
      </View>
    );
  return (
    <View style={styles.row}>
      <Text style={styles.rowTitle}>
        {profile.data.fullName ? `${profile.data.fullName}'s coach plan` : "Your coach plan"}
      </Text>
      {generation.isPending || roadmap.isPending ? (
        <Loading label="Checking your plan…" />
      ) : generation.isError || roadmap.isError ? (
        <>
          <ErrorMessage>Your plan status could not be checked.</ErrorMessage>
          <Action title="Check status" variant="secondary" onPress={refresh} />
        </>
      ) : roadmap.data?.roadmap ? (
        <>
          <Body>{roadmap.data.roadmap.weekPlans.length} weeks in your active training plan.</Body>
          <Action title="View training plan" onPress={() => router.push("/roadmap")} />
        </>
      ) : running(current?.status) ? (
        <>
          <Loading
            label={
              current?.status === RoadmapGenerationStatus.QUEUED
                ? "Your plan is queued…"
                : "Your coach is preparing your plan…"
            }
          />
          <Body>You can leave this screen. The server keeps your place.</Body>
          <Action
            title="Cancel plan preparation"
            variant="secondary"
            disabled={pending}
            onPress={() => {
              void changePlan("cancel");
            }}
          />
        </>
      ) : (
        <>
          <Body>
            {current?.status === RoadmapGenerationStatus.FAILED
              ? "Your plan could not be prepared. You can request it again."
              : current?.status === RoadmapGenerationStatus.CANCELLED
                ? "Plan preparation was cancelled."
                : "Your profile is ready for a coach plan."}
          </Body>
          <Action
            title={pending ? "Sending request…" : "Prepare my training plan"}
            disabled={pending}
            onPress={() => {
              void changePlan("start");
            }}
          />
        </>
      )}
      {error ? (
        <>
          <ErrorMessage>{error}</ErrorMessage>
          <Action title="Check current status" variant="secondary" onPress={refresh} />
        </>
      ) : null}
      <Action
        title="Review coach setup"
        variant="secondary"
        onPress={() => router.push("/onboarding")}
      />
    </View>
  );
}
