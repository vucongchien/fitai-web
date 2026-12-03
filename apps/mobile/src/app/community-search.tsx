import { useInfiniteQuery } from "@tanstack/react-query";
import { router } from "expo-router";
import { useState } from "react";
import { Pressable, Text } from "react-native";

import { useAuth, useClients } from "../auth/provider";
import { nextCursor, uniqueItems } from "../social/model";
import { PostCard } from "../social/post-card";
import { SocialTabs } from "../social/tabs";
import { ListScreen } from "../ui/list-screen";
import { Action, Body, ErrorMessage, Field, Loading, styles } from "../ui/primitives";

export default function SearchCommunity() {
  const clients = useClients();
  const { sessionKey } = useAuth();
  const [mode, setMode] = useState<"people" | "posts">("people");
  const [input, setInput] = useState("");
  const [term, setTerm] = useState("");
  const people = useInfiniteQuery({
    queryKey: [sessionKey, "social", "search-people", term],
    initialPageParam: "",
    queryFn: ({ signal, pageParam }) =>
      clients.social.searchUsers({ query: term, cursor: pageParam, pageSize: 20 }, { signal }),
    getNextPageParam: (last, _pages, _param, params) => nextCursor(last.nextCursor, params),
    enabled: mode === "people" && Boolean(term),
  });
  const posts = useInfiniteQuery({
    queryKey: [sessionKey, "social", "search-posts", term],
    initialPageParam: "",
    queryFn: ({ signal, pageParam }) =>
      clients.social.searchPosts({ query: term, cursor: pageParam, pageSize: 20 }, { signal }),
    getNextPageParam: (last, _pages, _param, params) => nextCursor(last.nextCursor, params),
    enabled: mode === "posts" && Boolean(term),
  });
  const state = mode === "people" ? people : posts;
  const header = (
    <>
      <Field
        label="Search community"
        value={input}
        onChangeText={setInput}
        returnKeyType="search"
        onSubmitEditing={() => setTerm(input.trim())}
      />
      <Action title="Search" onPress={() => setTerm(input.trim())} />
      <SocialTabs<"people" | "posts">
        value={mode}
        options={[
          { value: "people", label: "People" },
          { value: "posts", label: "Posts" },
        ]}
        onChange={setMode}
      />
      {!term ? (
        <Body>Enter a name or words from a post.</Body>
      ) : state.isPending ? (
        <Loading label="Searching…" />
      ) : null}
      {state.isError ? (
        <>
          <ErrorMessage>Search could not be completed.</ErrorMessage>
          <Action
            title="Retry search"
            onPress={() => {
              void state.refetch();
            }}
          />
        </>
      ) : null}
    </>
  );
  const footer = state.hasNextPage ? (
    <Action
      title="Load more results"
      variant="secondary"
      disabled={state.isFetchingNextPage}
      onPress={() => {
        void state.fetchNextPage();
      }}
    />
  ) : null;
  const empty = term && !state.isPending && !state.isError ? <Body>No results found.</Body> : null;
  if (mode === "posts")
    return (
      <ListScreen
        title="Search community"
        data={uniqueItems(posts.data?.pages.flatMap((page) => page.items) ?? [])}
        keyExtractor={(item) => item.id}
        renderItem={({ item }) => <PostCard item={item} />}
        ListFooterComponent={footer}
        ListEmptyComponent={empty}
      >
        {header}
      </ListScreen>
    );
  const users = Array.from(
    new Map(
      (people.data?.pages.flatMap((page) => page.users) ?? []).map((user) => [user.userId, user]),
    ).values(),
  );
  return (
    <ListScreen
      title="Search community"
      data={users}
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
          <Body>
            {item.followerCount} followers · {item.isFollowing ? "Following" : "Open profile"}
          </Body>
        </Pressable>
      )}
      ListFooterComponent={footer}
      ListEmptyComponent={empty}
    >
      {header}
    </ListScreen>
  );
}
