import { useInfiniteQuery } from "@tanstack/react-query";
import { router, useLocalSearchParams } from "expo-router";
import { useState } from "react";
import { Pressable, Text, View } from "react-native";

import { useAuth, useClients } from "../auth/provider";
import { nextCursor } from "../social/model";
import { SocialTabs } from "../social/tabs";
import { ListScreen } from "../ui/list-screen";
import { Action, Body, ErrorMessage, Loading, styles } from "../ui/primitives";

export default function FriendsScreen() {
  const clients = useClients();
  const auth = useAuth();
  const params = useLocalSearchParams<{ userId?: string }>();
  const id = typeof params.userId === "string" ? params.userId : (auth.userId ?? "");
  const [mode, setMode] = useState<"followers" | "following">("followers");
  const people = useInfiniteQuery({
    queryKey: [auth.sessionKey, "social", "friends", id, mode],
    initialPageParam: "",
    queryFn: async ({ signal, pageParam }) =>
      mode === "followers"
        ? clients.social.getFollowers({ userId: id, cursor: pageParam, pageSize: 20 }, { signal })
        : clients.social.getFollowing({ userId: id, cursor: pageParam, pageSize: 20 }, { signal }),
    getNextPageParam: (last, _pages, _param, params) => nextCursor(last.nextCursor, params),
    enabled: Boolean(id),
  });
  const members = Array.from(
    new Map(
      (
        people.data?.pages.flatMap((page) =>
          "followers" in page ? page.followers : page.following,
        ) ?? []
      ).map((person) => [person.userId, person]),
    ).values(),
  );
  return (
    <ListScreen
      title="People"
      data={members}
      keyExtractor={(item) => item.userId}
      renderItem={({ item }) => (
        <Pressable
          accessibilityRole="button"
          style={styles.row}
          onPress={() =>
            router.push({ pathname: "/person/[userId]", params: { userId: item.userId } })
          }
        >
          <Text style={styles.rowTitle}>{item.fullName || "Member"}</Text>
          <Body>{item.isFollowing ? "Following · Open profile" : "Open profile"}</Body>
        </Pressable>
      )}
      ListEmptyComponent={!people.isPending && !people.isError ? <Body>No {mode} yet.</Body> : null}
      ListFooterComponent={
        people.hasNextPage ? (
          <Action
            title="Load more people"
            variant="secondary"
            disabled={people.isFetchingNextPage}
            onPress={() => {
              void people.fetchNextPage();
            }}
          />
        ) : null
      }
    >
      <SocialTabs<"followers" | "following">
        value={mode}
        options={[
          { value: "followers", label: "Followers" },
          { value: "following", label: "Following" },
        ]}
        onChange={setMode}
      />
      {people.isPending ? <Loading label="Loading connections…" /> : null}
      {people.isError ? (
        <View>
          <ErrorMessage>Connections could not be loaded.</ErrorMessage>
          <Action
            title="Retry connections"
            onPress={() => {
              void people.refetch();
            }}
          />
        </View>
      ) : null}
    </ListScreen>
  );
}
