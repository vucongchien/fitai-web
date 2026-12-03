import { Code, ConnectError } from "@connectrpc/connect";
import { useInfiniteQuery, useQuery, useQueryClient } from "@tanstack/react-query";
import { router, useFocusEffect } from "expo-router";
import { useCallback, useRef, useState } from "react";
import { Alert, Share, Text, View } from "react-native";

import { optionalResult } from "../api/read-result";
import { useAccountWrite } from "../api/use-account-write";
import { inviteCode, ownedMatch, shareInviteUrl } from "../arena/model";
import { watchArena } from "../arena/watch";
import { useAuth, useClients } from "../auth/provider";
import { CameraPreflight } from "../camera/preflight";
import { Action, Body, ErrorMessage, Field, Loading, Screen, styles } from "../ui/primitives";
import { requireNoActiveWorkout } from "../workout/active-workout-check";

export default function ArenaScreen() {
  const clients = useClients();
  const cache = useQueryClient();
  const { sessionKey, userId, accountSignal } = useAuth();
  const write = useAccountWrite();
  const [prepared, setPrepared] = useState(false);
  const [code, setCode] = useState("");
  const [created, setCreated] = useState("");
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  const [streaming, setStreaming] = useState(false);
  const stream = useRef<AbortController | undefined>(undefined);
  const scope = useRef<AbortController | undefined>(undefined);
  useFocusEffect(
    useCallback(() => {
      const controller = new AbortController();
      scope.current = controller;
      setStreaming(false);
      setPrepared(false);
      void cache.invalidateQueries({ queryKey: [sessionKey, "active-match"] });
      void cache.invalidateQueries({ queryKey: [sessionKey, "match-history"] });
      return () => {
        controller.abort();
        scope.current = undefined;
        stream.current?.abort();
        stream.current = undefined;
      };
    }, [cache, sessionKey]),
  );
  const active = useQuery({
    queryKey: [sessionKey, "active-match"],
    queryFn: ({ signal }) => optionalResult(() => clients.arena.getActiveMatch({}, { signal })),
    refetchOnWindowFocus: "always",
    staleTime: 0,
  });
  const history = useInfiniteQuery({
    queryKey: [sessionKey, "match-history"],
    initialPageParam: "",
    queryFn: ({ signal, pageParam }) =>
      clients.arena.getMatchHistory({ pageSize: 20, pageToken: pageParam }, { signal }),
    getNextPageParam: (page) => page.nextPageToken || undefined,
  });
  const matches = Array.from(
    new Map(
      (history.data?.pages.flatMap((page) => page.matches) ?? []).map((match) => [
        match.matchId,
        match,
      ]),
    ).values(),
  );
  function open(matchId: string) {
    router.push({ pathname: "/match/[matchId]", params: { matchId } });
  }
  const stopWaiting = useCallback(() => {
    stream.current?.abort();
  }, []);
  async function watch(kind: "queue" | "invite", value?: string) {
    if (stream.current || !scope.current || !prepared || !accountSignal) return;
    const lifetime = scope.current;
    const controller = new AbortController();
    stream.current = controller;
    const cancel = () => controller.abort();
    accountSignal.addEventListener("abort", cancel, { once: true });
    lifetime.signal.addEventListener("abort", cancel, { once: true });
    setStreaming(true);
    setError("");
    try {
      const result = await watchArena({
        clients,
        target: kind === "queue" ? { kind } : { kind, code: inviteCode(value ?? created) },
        userId,
        signal: controller.signal,
        onNotice: setNotice,
      });
      if (controller.signal.aborted) return;
      if (result.kind === "matched") {
        setCreated("");
        open(result.matchId);
      } else if (result.kind === "closed") {
        setCreated("");
        setNotice("This invitation has closed. You can create a new link.");
      }
    } catch (cause) {
      if (!controller.signal.aborted)
        setError(cause instanceof Error ? cause.message : "Arena connection interrupted.");
    } finally {
      controller.abort();
      accountSignal.removeEventListener("abort", cancel);
      lifetime.signal.removeEventListener("abort", cancel);
      if (stream.current === controller) stream.current = undefined;
      if (!lifetime.signal.aborted) {
        setStreaming(false);
        void active.refetch();
      }
    }
  }
  function createInvite(force = false) {
    void write.run(
      async (signal) => {
        await requireNoActiveWorkout(clients.workouts, "creating an invite", signal);
        try {
          return {
            kind: "created" as const,
            response: await clients.arena.createInvite({ force }, { signal }),
          };
        } catch (cause) {
          if (!force && ConnectError.from(cause).code === Code.AlreadyExists)
            return { kind: "replacement" as const };
          throw cause;
        }
      },
      (result) => {
        if (result.kind === "replacement") {
          Alert.alert("Replace the open invitation?", "This closes the previous link.", [
            { text: "Keep link", style: "cancel" },
            { text: "Replace link", onPress: () => createInvite(true) },
          ]);
          return;
        }
        const value = inviteCode(result.response.code);
        setCreated(value);
        void watch("invite", value);
      },
    );
  }
  return (
    <Screen
      title="Solo Challenge"
      description="Challenge a friend or find an opponent. Scores are confirmed by the server."
    >
      {active.isPending ? (
        <Loading label="Checking your active match…" />
      ) : active.isError ? (
        <>
          <ErrorMessage>Could not check your active match.</ErrorMessage>
          <Action
            title="Check active match"
            onPress={() => {
              void active.refetch();
            }}
          />
        </>
      ) : active.data?.match ? (
        <Action
          title="Resume active match"
          onPress={() => open(ownedMatch(active.data?.match, userId).matchId)}
        />
      ) : null}
      {error || write.error ? <ErrorMessage>{error || write.error}</ErrorMessage> : null}
      {notice ? <Body>{notice}</Body> : null}
      <CameraPreflight onReady={setPrepared} onStop={stopWaiting} />
      {streaming ? (
        <Action
          title="Stop waiting"
          variant="secondary"
          onPress={() => {
            stream.current?.abort();
            setNotice("Stopped waiting. Check your active match in case an opponent was found.");
          }}
        />
      ) : (
        <>
          <Action
            title="Find an opponent"
            disabled={
              !prepared ||
              write.pending ||
              write.uncertain ||
              active.isPending ||
              active.isError ||
              !!active.data?.match ||
              !!created
            }
            onPress={() => {
              void watch("queue");
            }}
          />
          <Action
            title="Create a friend invite"
            variant="secondary"
            disabled={
              !prepared || write.pending || write.uncertain || !!created || !!active.data?.match
            }
            onPress={() => createInvite()}
          />
        </>
      )}
      {created ? (
        <View style={styles.panel}>
          <Text selectable style={styles.rowTitle}>
            Invite code: {created}
          </Text>
          <Action
            title="Share invite"
            variant="secondary"
            onPress={() => {
              const url = shareInviteUrl(created, process.env.EXPO_PUBLIC_ASSET_URL);
              void Share.share({
                message: ["Join my FITAI Arena match.", url, `Arena invite code: ${created}`]
                  .filter(Boolean)
                  .join("\n"),
              });
            }}
          />
          {!streaming ? (
            <Action
              title="Resume waiting for friend"
              onPress={() => {
                void watch("invite");
              }}
            />
          ) : null}
          <Action
            title="Cancel my invite"
            variant="danger"
            disabled={write.pending || write.uncertain}
            onPress={() => {
              void write.run(
                (signal) => clients.arena.cancelInvite({ code: created }, { signal }),
                () => {
                  stream.current?.abort();
                  setCreated("");
                  setNotice("Invite cancelled.");
                },
              );
            }}
          />
        </View>
      ) : null}
      <Field
        label="Friend's invite code"
        value={code}
        onChangeText={setCode}
        autoCapitalize="none"
        editable={!streaming}
      />
      <Action
        title="Review invite"
        variant="secondary"
        disabled={!code.trim() || streaming}
        onPress={() => {
          try {
            router.push({ pathname: "/invite/[code]", params: { code: inviteCode(code) } });
          } catch (cause) {
            setError(cause instanceof Error ? cause.message : "Invalid code.");
          }
        }}
      />
      <Text style={styles.rowTitle}>Match history</Text>
      {history.isPending ? (
        <Loading label="Loading Arena…" />
      ) : history.isError ? (
        <>
          <ErrorMessage>Could not load match history.</ErrorMessage>
          <Action
            title="Reload history"
            onPress={() => {
              void history.refetch();
            }}
          />
        </>
      ) : matches.length ? (
        matches.map((match) => (
          <Action
            key={match.matchId}
            title={`${match.exerciseName || "Match"} · ${match.status}`}
            variant="secondary"
            onPress={() => open(match.matchId)}
          />
        ))
      ) : (
        <Body>No matches yet.</Body>
      )}
      {history.hasNextPage ? (
        <Action
          title="More matches"
          disabled={history.isFetchingNextPage}
          onPress={() => {
            void history.fetchNextPage();
          }}
        />
      ) : null}
    </Screen>
  );
}
