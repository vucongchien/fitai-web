import { Code, ConnectError } from "@connectrpc/connect";
import { MatchStreamEventType } from "@fitai/contracts/contracts/core/solo_match/v1/message/match_message_pb";
import { useInfiniteQuery, useQuery } from "@tanstack/react-query";
import { router, useFocusEffect } from "expo-router";
import { useCallback, useRef, useState } from "react";
import { Share, Text, View } from "react-native";

import { optionalResult } from "../api/read-result";
import { managedStream } from "../api/stream";
import { useAccountWrite } from "../api/use-account-write";
import { inviteCode, ownedMatch } from "../arena/model";
import { useAuth, useClients } from "../auth/provider";
import { preparePose } from "../camera/capture";
import { Action, Body, ErrorMessage, Field, Loading, Screen, styles } from "../ui/primitives";

export default function ArenaScreen() {
  const clients = useClients();
  const { sessionKey, userId, accountSignal } = useAuth();
  const write = useAccountWrite();
  const [prepared, setPrepared] = useState(false);
  const [preparing, setPreparing] = useState(false);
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
      return () => {
        controller.abort();
        scope.current = undefined;
        stream.current?.abort();
        stream.current = undefined;
      };
    }, []),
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
  async function preflight() {
    if (preparing || !scope.current) return;
    const current = scope.current;
    setPreparing(true);
    setError("");
    try {
      await preparePose();
      if (!current.signal.aborted && !accountSignal?.aborted) setPrepared(true);
    } catch (cause) {
      if (!current.signal.aborted)
        setError(cause instanceof Error ? cause.message : "Camera is unavailable.");
    } finally {
      if (!current.signal.aborted) setPreparing(false);
    }
  }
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
      if (kind === "queue") {
        const workout = await clients.workouts.getActiveWorkoutSession(
          {},
          { signal: controller.signal },
        );
        if (workout.session)
          throw new Error("Finish your current workout before searching for an opponent.");
        for await (const event of managedStream(
          (signal) => clients.arena.joinQueue({}, { signal }),
          controller.signal,
        )) {
          if (controller.signal.aborted) return;
          setNotice(`${event.message} (${event.elapsedSeconds}s)`);
          if (event.type === MatchStreamEventType.MATCHED) {
            open(ownedMatch(event.match, userId).matchId);
            return;
          }
        }
      } else {
        for await (const event of managedStream(
          (signal) => clients.arena.watchInvite({ code: inviteCode(value ?? created) }, { signal }),
          controller.signal,
        )) {
          if (controller.signal.aborted) return;
          if (event.event.case === "matched") {
            open(ownedMatch(event.event.value, userId).matchId);
            return;
          }
          if (event.event.case === "closed") {
            setCreated("");
            setNotice("This invite is closed.");
            return;
          }
          setNotice("Waiting for your friend to accept…");
        }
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
  return (
    <Screen title="Arena">
      <Body>Challenge a friend or find an opponent. Scores are confirmed by the server.</Body>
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
      {!prepared ? (
        <Action
          title={preparing ? "Preparing camera and downloading model…" : "Prepare camera for Arena"}
          disabled={preparing}
          onPress={() => {
            void preflight();
          }}
        />
      ) : (
        <Body>Camera permission and model ready.</Body>
      )}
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
            onPress={() => {
              void write.run(
                async (signal) => {
                  const workout = await clients.workouts.getActiveWorkoutSession({}, { signal });
                  if (workout.session)
                    throw new ConnectError(
                      "Finish your current workout before creating an invite.",
                      Code.FailedPrecondition,
                    );
                  return clients.arena.createInvite({}, { signal });
                },
                (response) => {
                  const value = inviteCode(response.code);
                  setCreated(value);
                  void watch("invite", value);
                },
              );
            }}
          />
        </>
      )}
      {created ? (
        <View style={styles.section}>
          <Text selectable style={styles.rowTitle}>
            Invite code: {created}
          </Text>
          <Action
            title="Share invite code"
            variant="secondary"
            onPress={() => {
              void Share.share({
                message: `Join my FITAI Arena match. Open Arena and enter this code: ${created}`,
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
