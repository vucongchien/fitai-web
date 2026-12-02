import { Code, ConnectError } from "@connectrpc/connect";
import {
  ReactionType,
  type FeedItem,
} from "@fitai/contracts/contracts/supporting/social/v1/message/social_messages_pb";
import { useInfiniteQuery, useQuery, useQueryClient } from "@tanstack/react-query";
import { router, useLocalSearchParams } from "expo-router";
import { Trash2 } from "lucide-react-native";
import { useState } from "react";
import { Alert, Text, View } from "react-native";

import { useAccountWrite } from "../../api/use-account-write";
import { useAuth, useClients } from "../../auth/provider";
import { uniqueItems } from "../../social/model";
import { PostCard } from "../../social/post-card";
import { commentsQuery, postQuery } from "../../social/queries";
import { ListScreen } from "../../ui/list-screen";
import { IconButton } from "../../ui/navigation";
import { Action, Body, ErrorMessage, Field, Loading, Screen, styles } from "../../ui/primitives";

function PostActions({
  item,
  onDeleted,
  write,
  onReactionAccepted,
  pendingReaction,
}: {
  item: FeedItem;
  onDeleted(): void;
  write: ReturnType<typeof useAccountWrite>;
  onReactionAccepted(value: string): void;
  pendingReaction?: string;
}) {
  const clients = useClients();
  const { sessionKey, userId } = useAuth();
  const cache = useQueryClient();
  function react(reactionType: ReactionType) {
    void write.run(
      async (signal) => {
        const result = await clients.social.reactTarget(
          { feedItemId: item.id, reactionType },
          { signal },
        );
        if (!result.success)
          throw new ConnectError("The reaction could not be confirmed.", Code.Unknown);
        return result;
      },
      (result) => {
        onReactionAccepted(result.currentReaction);
        void cache.invalidateQueries({ queryKey: [sessionKey, "social", "post", item.id] });
        void cache.invalidateQueries({ queryKey: [sessionKey, "social", "feed"] });
      },
    );
  }
  function remove() {
    Alert.alert("Delete post?", "This post and its conversation will be removed.", [
      { text: "Keep post", style: "cancel" },
      {
        text: "Delete post",
        style: "destructive",
        onPress: () => {
          void write.run(
            async (signal) => {
              const result = await clients.social.deleteFeedItem(
                { feedItemId: item.id },
                { signal },
              );
              if (!result.success)
                throw new ConnectError("Deletion could not be confirmed.", Code.Unknown);
            },
            () => {
              void cache.invalidateQueries({ queryKey: [sessionKey, "social"] });
              onDeleted();
            },
          );
        },
      },
    ]);
  }
  return (
    <View style={styles.section}>
      <View
        style={{
          flexDirection: "row",
          alignItems: "center",
          justifyContent: "space-between",
          gap: 12,
        }}
      >
        <View style={{ flex: 1 }}>
          <Body>
            {item.userReaction
              ? `Your reaction: ${item.userReaction.toLowerCase()}. Select it again to remove it.`
              : "Choose a reaction"}
          </Body>
        </View>
        {item.userId === userId ? (
          <IconButton
            label="Delete post"
            icon={Trash2}
            disabled={write.locked || pendingReaction !== undefined}
            onPress={remove}
          />
        ) : null}
      </View>
      <View style={{ flexDirection: "row", gap: 8, flexWrap: "wrap" }}>
        {[ReactionType.LIKE, ReactionType.FIRE, ReactionType.MUSCLE, ReactionType.CLAP].map(
          (type) => (
            <Action
              key={type}
              title={ReactionType[type].toLowerCase()}
              variant="secondary"
              disabled={write.locked || pendingReaction !== undefined}
              onPress={() => react(type)}
            />
          ),
        )}
      </View>
      {pendingReaction !== undefined ? (
        <Body>Reaction request accepted. Waiting for the post to update.</Body>
      ) : null}
    </View>
  );
}

function CommentForm({
  postId,
  parentId,
  onSaved,
  write,
  content,
  setContent,
}: {
  postId: string;
  parentId?: string;
  onSaved(): void;
  write: ReturnType<typeof useAccountWrite>;
  content: string;
  setContent(value: string): void;
}) {
  const clients = useClients();
  const { userId } = useAuth();
  return (
    <View style={styles.section}>
      <Field
        label={parentId ? "Your reply" : "Your comment"}
        value={content}
        onChangeText={setContent}
        multiline
        editable={!write.locked}
      />
      <Action
        title={write.pending ? "Sending…" : parentId ? "Reply" : "Post comment"}
        disabled={write.locked || !content.trim()}
        onPress={() => {
          void write.run(
            async (signal) => {
              const result = await clients.social.addComment(
                { feedItemId: postId, content: content.trim(), parentId },
                { signal },
              );
              if (
                !result.comment?.id ||
                result.comment.userId !== userId ||
                result.comment.feedItemId !== postId
              )
                throw new ConnectError(
                  "Comment acknowledgment could not be confirmed.",
                  Code.Unknown,
                );
            },
            () => {
              setContent("");
              onSaved();
            },
          );
        }}
      />
    </View>
  );
}

function PostDetail({ id, onReloaded }: { id: string; onReloaded(): void }) {
  const clients = useClients();
  const { sessionKey, userId, accountSignal } = useAuth();
  const cache = useQueryClient();
  const [requestedReaction, setRequestedReaction] = useState<{ value: string; until: number }>();
  const post = useQuery({
    ...postQuery(clients, sessionKey, id),
    refetchInterval: (query) =>
      requestedReaction &&
      Date.now() < requestedReaction.until &&
      query.state.data?.item?.userReaction !== requestedReaction.value
        ? 1_000
        : false,
  });
  const comments = useInfiniteQuery(commentsQuery(clients, sessionKey, id));
  const deletion = useAccountWrite();
  const [reply, setReply] = useState<string>();
  const [content, setContent] = useState("");
  const [reloadError, setReloadError] = useState("");
  function refresh() {
    void cache.invalidateQueries({ queryKey: [sessionKey, "social", "comments", id] });
    void cache.invalidateQueries({ queryKey: [sessionKey, "social", "post", id] });
  }
  async function reload() {
    setReloadError("");
    try {
      const result = await post.refetch();
      if (result.isError || !result.data?.item) throw new Error("Could not reload this post.");
      const loaded = await comments.refetch();
      if (loaded.isError) throw new Error("Comments could not be reloaded.");
      if (accountSignal?.aborted) return;
      onReloaded();
      setReply(undefined);
    } catch {
      setReloadError("Could not reload. Your unsent comment has been kept.");
    }
  }
  if (post.isPending)
    return (
      <Screen title="Conversation">
        <Loading label="Loading post…" />
      </Screen>
    );
  if (post.isError || !post.data.item)
    return (
      <Screen title="Conversation">
        <ErrorMessage>
          This post could not be opened. It may have been removed or access may have changed.
        </ErrorMessage>
        <Action
          title="Retry post"
          onPress={() => {
            void post.refetch();
          }}
        />
      </Screen>
    );
  return (
    <ListScreen
      refreshing={post.isRefetching || comments.isRefetching}
      onRefresh={refresh}
      data={uniqueItems(comments.data?.pages.flatMap((page) => page.comments) ?? [])}
      keyExtractor={(item) => item.id}
      renderItem={({ item }) => (
        <View style={styles.row}>
          <Text style={styles.rowTitle}>{item.authorName || "Member"}</Text>
          {item.parentId ? <Body>Reply to an earlier comment</Body> : null}
          <Text style={styles.body}>{item.content}</Text>
          <Action
            title="Reply to comment"
            variant="secondary"
            disabled={deletion.locked}
            onPress={() => setReply(item.id)}
          />
          {item.userId === userId ? (
            <Action
              title="Delete comment"
              variant="secondary"
              disabled={deletion.locked}
              onPress={() =>
                Alert.alert("Delete comment?", "This cannot be undone.", [
                  { text: "Keep", style: "cancel" },
                  {
                    text: "Delete",
                    style: "destructive",
                    onPress: () => {
                      void deletion.run(async (signal) => {
                        const result = await clients.social.deleteComment(
                          { commentId: item.id },
                          { signal },
                        );
                        if (!result.success)
                          throw new ConnectError("Deletion could not be confirmed.", Code.Unknown);
                      }, refresh);
                    },
                  },
                ])
              }
            />
          ) : null}
        </View>
      )}
      ListFooterComponent={
        comments.hasNextPage ? (
          <Action
            title="Load more comments"
            variant="secondary"
            disabled={comments.isFetchingNextPage}
            onPress={() => {
              void comments.fetchNextPage();
            }}
          />
        ) : null
      }
      ListEmptyComponent={
        !comments.isPending && !comments.isError ? <Body>No comments yet.</Body> : null
      }
    >
      <PostCard item={post.data.item} footer={null} />
      <Body>
        {post.data.item.reactionCount} reactions · {post.data.item.commentCount} comments
      </Body>
      <PostActions
        write={deletion}
        onReactionAccepted={(value) => setRequestedReaction({ value, until: Date.now() + 15_000 })}
        pendingReaction={
          requestedReaction && post.data.item.userReaction !== requestedReaction.value
            ? requestedReaction.value
            : undefined
        }
        item={post.data.item}
        onDeleted={() => router.replace("/community")}
      />
      {reply ? (
        <>
          <Body>Replying to the selected comment.</Body>
          <Action
            title="Cancel reply"
            variant="secondary"
            disabled={deletion.locked}
            onPress={() => setReply(undefined)}
          />
        </>
      ) : null}
      <CommentForm
        write={deletion}
        content={content}
        setContent={setContent}
        postId={id}
        parentId={reply}
        onSaved={refresh}
      />
      {comments.isPending ? <Loading label="Loading comments…" /> : null}
      {comments.isError ? <ErrorMessage>Comments could not be loaded.</ErrorMessage> : null}
      {deletion.error || reloadError ? (
        <ErrorMessage>{deletion.error || reloadError}</ErrorMessage>
      ) : null}
      {content || deletion.uncertain || comments.isError || reloadError ? (
        <Action
          title="Reload post & discard unsent comment"
          variant="secondary"
          disabled={post.isFetching || comments.isFetching || deletion.pending}
          onPress={() => {
            void reload();
          }}
        />
      ) : null}
    </ListScreen>
  );
}

export default function PostScreen() {
  const { postId } = useLocalSearchParams<{ postId: string }>();
  const { sessionKey } = useAuth();
  const [revision, setRevision] = useState(0);
  return typeof postId === "string" && postId ? (
    <PostDetail
      key={`${sessionKey}:${postId}:${revision}`}
      id={postId}
      onReloaded={() => setRevision((value) => value + 1)}
    />
  ) : (
    <Screen title="Conversation">
      <ErrorMessage>Post ID is missing.</ErrorMessage>
    </Screen>
  );
}
