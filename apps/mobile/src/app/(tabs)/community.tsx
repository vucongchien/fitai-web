import { useInfiniteQuery } from "@tanstack/react-query";
import { router } from "expo-router";
import { Pencil, UserRound } from "lucide-react-native";
import { useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";

import { useAuth, useClients } from "../../auth/provider";
import { uniqueItems } from "../../social/model";
import { PostCard } from "../../social/post-card";
import { feedQuery } from "../../social/queries";
import { SocialTabs } from "../../social/tabs";
import { ListScreen } from "../../ui/list-screen";
import { IconButton } from "../../ui/navigation";
import { Action, Body, colors, ErrorMessage, fonts, Loading } from "../../ui/primitives";
import { radius, space } from "../../ui/theme";

export default function CommunityScreen() {
  const clients = useClients();
  const { sessionKey, userId } = useAuth();
  const [mode, setMode] = useState<"all" | "following">("all");
  const feed = useInfiniteQuery(feedQuery(clients, sessionKey, mode));
  return (
    <ListScreen
      data={uniqueItems(feed.data?.pages.flatMap((page) => page.items) ?? [])}
      keyExtractor={(item) => item.id}
      refreshing={feed.isRefetching && !feed.isFetchingNextPage}
      onRefresh={() => {
        void feed.refetch();
      }}
      renderItem={({ item }) => <PostCard item={item} />}
      ListEmptyComponent={
        !feed.isPending && !feed.isError ? (
          <Body>
            {feed.hasNextPage
              ? "No visible posts on this page. Load more to keep browsing."
              : mode === "following"
                ? "Posts from people you follow will appear here."
                : "No posts yet. Share a training update."}
          </Body>
        ) : null
      }
      ListFooterComponent={
        feed.hasNextPage ? (
          <Action
            title={feed.isFetchingNextPage ? "Loading…" : "Load more posts"}
            variant="secondary"
            disabled={feed.isFetchingNextPage}
            onPress={() => {
              void feed.fetchNextPage();
            }}
          />
        ) : null
      }
    >
      <SocialTabs<"all" | "following">
        value={mode}
        onChange={setMode}
        options={[
          { value: "all", label: "For You" },
          { value: "following", label: "Following" },
        ]}
      />
      <View style={composer.frame}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Share an update"
          style={({ pressed }) => [composer.entry, pressed && composer.pressed]}
          onPress={() => router.push("/community-compose")}
        >
          <Pencil size={20} color={colors.muted} strokeWidth={1.8} />
          <Text style={composer.label}>What's new?</Text>
        </Pressable>
        <IconButton
          label="Your posts & connections"
          icon={UserRound}
          onPress={() =>
            router.push({ pathname: "/person/[userId]", params: { userId: userId ?? "" } })
          }
        />
      </View>
      {feed.isPending ? <Loading label="Loading community…" /> : null}
      {feed.isError ? (
        <>
          <ErrorMessage>Could not load the feed.</ErrorMessage>
          <Action
            title="Retry feed"
            onPress={() => {
              void feed.refetch();
            }}
          />
        </>
      ) : null}
    </ListScreen>
  );
}

const composer = StyleSheet.create({
  frame: {
    flexDirection: "row",
    alignItems: "center",
    borderWidth: 1,
    borderColor: colors.divider,
    borderRadius: radius.surface,
    padding: space.xs,
  },
  entry: {
    flex: 1,
    minHeight: 48,
    flexDirection: "row",
    alignItems: "center",
    gap: space.compact,
    paddingHorizontal: space.compact,
    borderRadius: radius.input,
  },
  label: { flexShrink: 1, color: colors.muted, fontFamily: fonts.body, fontSize: 16 },
  pressed: { backgroundColor: colors.blueSoft },
});
