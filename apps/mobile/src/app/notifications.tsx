import { useInfiniteQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { router } from "expo-router";
import { Text, View } from "react-native";

import { useAuth, useClients } from "../auth/provider";
import { notificationTarget, uniqueNotifications } from "../notifications/model";
import { notificationQuery } from "../notifications/queries";
import { ListScreen } from "../ui/list-screen";
import { Action, Body, ErrorMessage, Loading, styles } from "../ui/primitives";

export default function NotificationsScreen() {
  const clients = useClients();
  const { sessionKey, accountSignal } = useAuth();
  const cache = useQueryClient();
  const notifications = useInfiniteQuery(notificationQuery(clients, sessionKey));
  const read = useMutation({
    mutationFn: async (notificationId: string) => {
      if (!accountSignal || accountSignal.aborted) throw new Error("Your session has ended.");
      const response = await clients.notifications.markNotificationAsRead(
        { notificationId },
        { signal: accountSignal },
      );
      if (!response.success)
        throw new Error("Could not confirm the read status. Reload and try again.");
    },
    onSettled: () => {
      if (!accountSignal?.aborted)
        void cache.invalidateQueries({ queryKey: [sessionKey, "notifications"] });
    },
    retry: false,
  });
  const items = uniqueNotifications(
    notifications.data?.pages.flatMap((page) => page.notifications) ?? [],
  );
  return (
    <ListScreen
      title="Your notifications"
      data={items}
      keyExtractor={(item) => item.notificationId}
      refreshing={notifications.isRefetching && !notifications.isFetchingNextPage}
      onRefresh={() => {
        void notifications.refetch();
      }}
      renderItem={({ item }) => {
        const target = notificationTarget(item.data);
        return (
          <View style={styles.row}>
            <Body>
              {item.isRead ? "Read" : "Unread"} · {item.createdAt || "Date unavailable"}
            </Body>
            <Text accessibilityRole="header" style={styles.rowTitle}>
              {item.title}
            </Text>
            <Body>{item.body}</Body>
            {target ? (
              <Action
                title="Open related page"
                variant="secondary"
                onPress={() => router.push(target)}
              />
            ) : null}
            {!item.isRead ? (
              <Action
                title={
                  read.isPending && read.variables === item.notificationId
                    ? "Marking read…"
                    : "Mark as read"
                }
                variant="secondary"
                disabled={read.isPending}
                onPress={() => read.mutate(item.notificationId)}
              />
            ) : null}
          </View>
        );
      }}
      ListFooterComponent={
        notifications.hasNextPage ? (
          <Action
            title={notifications.isFetchingNextPage ? "Loading…" : "Load more notifications"}
            variant="secondary"
            disabled={notifications.isFetchingNextPage}
            onPress={() => {
              void notifications.fetchNextPage();
            }}
          />
        ) : null
      }
    >
      <Body>Coach messages, milestones and updates to your plan.</Body>
      <Action
        title="Notification preferences"
        variant="secondary"
        onPress={() => router.push("/notification-settings")}
      />
      {notifications.isPending ? <Loading label="Loading notifications…" /> : null}
      {notifications.isError ? (
        <>
          <ErrorMessage>
            Could not load notifications. Your read status has not been changed locally.
          </ErrorMessage>
          <Action
            title="Reload notifications"
            onPress={() => {
              void notifications.refetch();
            }}
          />
        </>
      ) : !notifications.isPending && !items.length ? (
        <Body>No notifications yet. Your next coach message will appear here.</Body>
      ) : null}
      {read.isError ? (
        <ErrorMessage>
          Read status could not be confirmed. Reload to check the latest status before trying again.
        </ErrorMessage>
      ) : null}
      {items.length ? (
        <Action
          title={
            read.isPending && read.variables === "all" ? "Marking all read…" : "Mark all as read"
          }
          variant="secondary"
          disabled={read.isPending}
          onPress={() => read.mutate("all")}
        />
      ) : null}
    </ListScreen>
  );
}
