import { Code, ConnectError } from "@connectrpc/connect";
import { RoadmapGenerationStatus } from "@fitai/contracts/contracts/core/coaching/v1/message/coaching_messages_pb";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { router } from "expo-router";
import { Sparkles } from "lucide-react-native";
import { useRef, useState } from "react";
import { StyleSheet, Text, View } from "react-native";

import { mobileKeys } from "../api/query-keys";
import { optionalResult } from "../api/read-result";
import { useAuth, useClients } from "../auth/provider";
import { Action, Body, colors, ErrorMessage, Loading, styles } from "../ui/primitives";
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
    queryFn: async ({ signal }) => {
      const result = await optionalResult(() =>
        clients.coaching.getRoadmapGeneration({}, { signal }),
      );
      if (!signal.aborted && result?.generation?.status === RoadmapGenerationStatus.SUCCEEDED)
        await cache.invalidateQueries({ queryKey: mobileKeys.activeRoadmap(sessionKey) });
      return result;
    },
    refetchInterval: (query) => (running(query.state.data?.generation?.status) ? 3_000 : false),
  });
  const current = generation.data?.generation;
  const roadmap = useQuery({
    queryKey: mobileKeys.roadmapDetail(sessionKey),
    queryFn: ({ signal }) =>
      optionalResult(() => clients.coaching.getActiveRoadmap({}, { signal })),
    refetchInterval: running(current?.status) ? 3_000 : false,
  });
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const busy = useRef(false);

  function refresh() {
    void cache.invalidateQueries({ queryKey: [sessionKey, "generation"] });
    void cache.invalidateQueries({ queryKey: mobileKeys.activeRoadmap(sessionKey) });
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
      <View style={notice.container}>
        <View style={notice.heading}>
          <Sparkles size={20} color={colors.blue} />
          <Text style={styles.rowTitle}>Complete your profile</Text>
        </View>
        <Body>
          {profile.data?.missingFields.length
            ? `Your coach still needs: ${profile.data.missingFields.map((value) => value.replaceAll("_", " ")).join(", ")}.`
            : "Choose your goals, available time and safety constraints to prepare your plan."}
        </Body>
        <Action title="Complete profile" onPress={() => router.push("/onboarding")} />
      </View>
    );
  if (roadmap.data?.roadmap && !running(current?.status) && !generation.isError && !roadmap.isError)
    return null;
  return (
    <View style={notice.container}>
      <View style={notice.heading}>
        <Sparkles size={20} color={colors.blue} />
        <Text style={styles.rowTitle}>Your coach plan</Text>
      </View>
      {generation.isPending || roadmap.isPending ? (
        <Loading label="Checking your plan…" />
      ) : generation.isError || roadmap.isError ? (
        <>
          <ErrorMessage>Your plan status could not be checked.</ErrorMessage>
          <Action title="Check status" variant="secondary" onPress={refresh} />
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
    </View>
  );
}

const notice = StyleSheet.create({
  container: { borderWidth: 1, borderColor: colors.border, borderRadius: 16, padding: 16, gap: 12 },
  heading: { flexDirection: "row", alignItems: "center", gap: 10 },
});
