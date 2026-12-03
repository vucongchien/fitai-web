import { Code, ConnectError } from "@connectrpc/connect";
import { useInfiniteQuery, useQuery, useQueryClient } from "@tanstack/react-query";
import { router, useLocalSearchParams } from "expo-router";
import { useState } from "react";

import { useAccountWrite } from "../../api/use-account-write";
import { useAuth, useClients } from "../../auth/provider";
import { uniqueItems } from "../../social/model";
import { PostCard } from "../../social/post-card";
import { profileFeedQuery, socialProfileQuery } from "../../social/queries";
import { ListScreen } from "../../ui/list-screen";
import { Action, Body, ErrorMessage, Loading, Screen } from "../../ui/primitives";

function Person({ id, onReloaded }: { id: string; onReloaded(): void }) {
  const clients = useClients();
  const { sessionKey, userId, accountSignal } = useAuth();
  const cache = useQueryClient();
  const [requestedFollow, setRequestedFollow] = useState<{ value: boolean; until: number }>();
  const profile = useQuery({
    ...socialProfileQuery(clients, sessionKey, id),
    refetchInterval: (query) =>
      requestedFollow &&
      Date.now() < requestedFollow.until &&
      query.state.data?.isFollowing !== requestedFollow.value
        ? 1_000
        : false,
  });
  const feed = useInfiniteQuery(profileFeedQuery(clients, sessionKey, id));
  const write = useAccountWrite();
  const [reloadError, setReloadError] = useState("");
  const waiting =
    requestedFollow !== undefined && profile.data?.isFollowing !== requestedFollow.value;
  function follow() {
    const expected = !profile.data?.isFollowing;
    void write.run(
      async (signal) => {
        const request = { followingId: id };
        const response = profile.data?.isFollowing
          ? await clients.social.unfollowUser(request, { signal })
          : await clients.social.followUser(request, { signal });
        if (!response.success)
          throw new ConnectError("Follow status could not be confirmed.", Code.Unknown);
      },
      () => {
        setRequestedFollow({ value: expected, until: Date.now() + 15_000 });
        void cache.invalidateQueries({ queryKey: [sessionKey, "social"] });
      },
    );
  }
  async function reload() {
    setReloadError("");
    const result = await profile.refetch();
    if (accountSignal?.aborted) return;
    if (result.isError) {
      setReloadError("Could not reload this profile.");
      return;
    }
    void feed.refetch();
    onReloaded();
  }
  return (
    <ListScreen
      title={profile.data?.fullName || "Member profile"}
      data={uniqueItems(feed.data?.pages.flatMap((page) => page.items) ?? [])}
      keyExtractor={(item) => item.id}
      renderItem={({ item }) => <PostCard item={item} />}
      ListEmptyComponent={
        !feed.isPending && !feed.isError ? <Body>No posts available to you.</Body> : null
      }
      ListFooterComponent={
        feed.hasNextPage ? (
          <Action
            title="Load more posts"
            variant="secondary"
            disabled={feed.isFetchingNextPage}
            onPress={() => {
              void feed.fetchNextPage();
            }}
          />
        ) : null
      }
    >
      {profile.isPending ? (
        <Loading label="Loading member…" />
      ) : profile.isError ? (
        <ErrorMessage>Could not load this member.</ErrorMessage>
      ) : profile.data ? (
        <>
          <Body>
            {profile.data.postCount} posts · {profile.data.followerCount} followers ·{" "}
            {profile.data.followingCount} following
          </Body>
          {id !== userId ? (
            <Action
              title={
                write.pending || waiting
                  ? "Updating…"
                  : profile.data.isFollowing
                    ? "Unfollow"
                    : "Follow"
              }
              disabled={write.locked || profile.isFetching || waiting}
              onPress={follow}
            />
          ) : null}
          <Action
            title="Followers & following"
            variant="secondary"
            onPress={() => router.push({ pathname: "/friends", params: { userId: id } })}
          />
        </>
      ) : null}
      {write.error || reloadError ? (
        <ErrorMessage>{write.error || reloadError}</ErrorMessage>
      ) : null}
      {waiting ? (
        <Body>
          Follow request accepted. Waiting for your connections to update; reload this profile to
          check again.
        </Body>
      ) : null}
      <Action
        title="Reload profile"
        variant="secondary"
        disabled={profile.isFetching || write.pending}
        onPress={() => {
          void reload();
        }}
      />
      {feed.isPending ? <Loading label="Loading posts…" /> : null}
      {feed.isError ? (
        <>
          <ErrorMessage>Could not load posts.</ErrorMessage>
          <Action
            title="Retry posts"
            onPress={() => {
              void feed.refetch();
            }}
          />
        </>
      ) : null}
    </ListScreen>
  );
}

export default function PersonScreen() {
  const { userId } = useLocalSearchParams<{ userId: string }>();
  const auth = useAuth();
  const [revision, setRevision] = useState(0);
  return typeof userId === "string" && userId ? (
    <Person
      key={`${auth.sessionKey}:${userId}:${revision}`}
      id={userId}
      onReloaded={() => setRevision((value) => value + 1)}
    />
  ) : (
    <Screen title="Member profile">
      <ErrorMessage>Member ID is missing.</ErrorMessage>
    </Screen>
  );
}
