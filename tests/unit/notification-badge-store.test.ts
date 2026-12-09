import { beforeEach, describe, expect, it, vi } from "vitest";

const mockListNotifications = vi.fn();
vi.mock("@/features/notification/server/notification-actions", () => ({
  listNotificationsAction: (...args: unknown[]) => mockListNotifications(...args),
}));

import { notificationBadgeStore } from "@/shared/ui/header-actions";

describe("notificationBadgeStore", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    notificationBadgeStore.setHasUnread(false);
  });

  it("updates snapshot and notifies listeners immediately on setHasUnread", () => {
    const listener = vi.fn();
    const unsubscribe = notificationBadgeStore.subscribe(listener);

    notificationBadgeStore.setHasUnread(true);
    expect(notificationBadgeStore.getSnapshot()).toBe(true);
    expect(listener).toHaveBeenCalledTimes(1);

    notificationBadgeStore.setHasUnread(false);
    expect(notificationBadgeStore.getSnapshot()).toBe(false);
    expect(listener).toHaveBeenCalledTimes(2);

    unsubscribe();
  });

  it("ignores stale in-flight refresh results after setHasUnread", async () => {
    let resolveFetch!: (value: {
      notifications: Array<{
        id: string;
        title: string;
        body: string;
        isRead: boolean;
        createdAt: string;
        data: Record<string, string>;
      }>;
      totalCount: number;
    }) => void;

    mockListNotifications.mockReturnValue(
      new Promise((resolve) => {
        resolveFetch = resolve;
      }),
    );

    const refreshPromise = notificationBadgeStore.refresh();

    // User reads all notifications while refresh is still in-flight
    notificationBadgeStore.setHasUnread(false);
    expect(notificationBadgeStore.getSnapshot()).toBe(false);

    // Stale server response arrives claiming there is an unread notification
    resolveFetch({
      notifications: [
        {
          id: "n-1",
          title: "Old",
          body: "Body",
          isRead: false,
          createdAt: new Date().toISOString(),
          data: {},
        },
      ],
      totalCount: 1,
    });

    await refreshPromise;

    expect(notificationBadgeStore.getSnapshot()).toBe(false);
  });
});
