import { Code, ConnectError } from "@connectrpc/connect";
import { InviteStatus } from "@fitai/contracts/contracts/core/solo_match/v1/message/invite_message_pb";
import { useQuery } from "@tanstack/react-query";
import { router, useLocalSearchParams } from "expo-router";

import { useAccountWrite } from "../../api/use-account-write";
import { inviteCode, ownedMatch } from "../../arena/model";
import { useAuth, useClients } from "../../auth/provider";
import { preparePose } from "../../camera/capture";
import { Action, Body, ErrorMessage, Loading, Screen } from "../../ui/primitives";

export default function InviteScreen() {
  const { code } = useLocalSearchParams<{ code: string }>();
  const { sessionKey, userId } = useAuth();
  const clients = useClients();
  const write = useAccountWrite();
  const query = useQuery({
    queryKey: [sessionKey, "arena-invite", code],
    queryFn: ({ signal }) => clients.arena.getInvite({ code: inviteCode(code) }, { signal }),
    staleTime: 0,
    refetchInterval: 10000,
  });
  return (
    <Screen title="Friend invite">
      {query.isPending ? (
        <Loading label="Loading Arena…" />
      ) : query.isError ? (
        <>
          <ErrorMessage>This invite could not be loaded.</ErrorMessage>
          <Action
            title="Reload invite"
            onPress={() => {
              void query.refetch();
            }}
          />
        </>
      ) : null}
      {write.error ? <ErrorMessage>{write.error}</ErrorMessage> : null}
      {query.data ? (
        <>
          <Body>{query.data.inviterDisplayName || "A friend"} invited you to Arena.</Body>
          {query.data.status !== InviteStatus.OPEN ? (
            <Body>This invite is closed or expired.</Body>
          ) : (
            <Action
              title={
                write.pending ? "Preparing camera and joining…" : "Prepare camera and accept invite"
              }
              disabled={write.pending || write.uncertain || query.isError || query.isFetching}
              onPress={() => {
                void write.run(
                  async (signal) => {
                    await preparePose();
                    const current = await clients.workouts.getActiveWorkoutSession({}, { signal });
                    if (current.session)
                      throw new ConnectError(
                        "Finish your current workout before accepting an invite.",
                        Code.FailedPrecondition,
                      );
                    const response = await clients.arena.acceptInvite(
                      { code: inviteCode(code) },
                      { signal },
                    );
                    return ownedMatch(response.match, userId);
                  },
                  (match) =>
                    router.replace({
                      pathname: "/match/[matchId]",
                      params: { matchId: match.matchId },
                    }),
                );
              }}
            />
          )}
        </>
      ) : null}
      <Action
        title="Check active match"
        variant="secondary"
        onPress={() => router.replace("/arena")}
      />
    </Screen>
  );
}
