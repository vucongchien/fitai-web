import { fireEvent, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { renderWithIntl } from "../support/intl";

const mockPush = vi.fn();
const mockRefresh = vi.fn();
vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: mockPush, refresh: mockRefresh }),
}));

const mockMarkAsRead = vi.fn();
const mockListNotifications = vi.fn();
vi.mock("@/features/notification/server/notification-actions", () => ({
  markNotificationAsReadAction: (...args: unknown[]) => mockMarkAsRead(...args),
  listNotificationsAction: (...args: unknown[]) => mockListNotifications(...args),
}));

vi.mock("@/shared/ui/pull-to-refresh", () => ({
  PullToRefresh: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
}));

const mockSetHasUnread = vi.fn();
const mockBadgeRefresh = vi.fn().mockResolvedValue(undefined);
vi.mock("@/shared/ui/header-actions", () => ({
  HeaderActions: () => <div data-testid="header-actions" />,
  notificationBadgeStore: {
    setHasUnread: (...args: unknown[]) => mockSetHasUnread(...args),
    refresh: (...args: unknown[]) => mockBadgeRefresh(...args),
  },
}));

const mockMarkReadOptimistic = vi.fn();
const mockRevertRead = vi.fn();
const mockListRefresh = vi.fn().mockResolvedValue(undefined);
vi.mock("@/shared/ui/side-panel/quick-notifications-pane", () => ({
  notificationListStore: {
    markReadOptimistic: (...args: unknown[]) => mockMarkReadOptimistic(...args),
    revertRead: (...args: unknown[]) => mockRevertRead(...args),
    refresh: (...args: unknown[]) => mockListRefresh(...args),
  },
}));

import { NotificationsView } from "@/features/notification/ui/notifications-view";

describe("NotificationsView", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockMarkAsRead.mockResolvedValue(true);
  });

  it("renders empty state when there are no notifications", () => {
    renderWithIntl(<NotificationsView initialNotifications={[]} />);
    expect(screen.getByText(/No notifications yet/i)).toBeInTheDocument();
  });

  it("syncs badge immediately when reading the last unread notification", async () => {
    renderWithIntl(
      <NotificationsView
        initialNotifications={[
          {
            id: "notif-1",
            title: "Workout reminder",
            body: "Time to train",
            time: "Just now",
            icon: "plan",
            read: false,
            data: {},
          },
        ]}
      />,
    );

    fireEvent.click(screen.getByText("Workout reminder"));

    expect(mockSetHasUnread).toHaveBeenCalledWith(false);
    expect(mockMarkReadOptimistic).toHaveBeenCalledWith("notif-1");

    await waitFor(() => {
      expect(mockMarkAsRead).toHaveBeenCalledWith("notif-1");
      expect(mockBadgeRefresh).toHaveBeenCalledTimes(1);
    });
  });

  it("rolls back badge when markNotificationAsReadAction fails", async () => {
    mockMarkAsRead.mockResolvedValue(false);

    renderWithIntl(
      <NotificationsView
        initialNotifications={[
          {
            id: "notif-1",
            title: "Workout reminder",
            body: "Time to train",
            time: "Just now",
            icon: "plan",
            read: false,
            data: {},
          },
        ]}
      />,
    );

    fireEvent.click(screen.getByText("Workout reminder"));
    expect(mockSetHasUnread).toHaveBeenCalledWith(false);

    await waitFor(() => {
      expect(mockRevertRead).toHaveBeenCalledWith("notif-1");
      expect(mockSetHasUnread).toHaveBeenLastCalledWith(true);
    });
  });

  it("syncs badge immediately when clicking mark all as read", async () => {
    renderWithIntl(
      <NotificationsView
        initialNotifications={[
          {
            id: "notif-1",
            title: "First",
            body: "Body 1",
            time: "Just now",
            icon: "plan",
            read: false,
            data: {},
          },
          {
            id: "notif-2",
            title: "Second",
            body: "Body 2",
            time: "Just now",
            icon: "plan",
            read: false,
            data: {},
          },
        ]}
      />,
    );

    fireEvent.click(screen.getByRole("button", { name: /Mark all as read/i }));

    expect(mockSetHasUnread).toHaveBeenCalledWith(false);
    expect(mockMarkReadOptimistic).toHaveBeenCalledWith("all");

    await waitFor(() => {
      expect(mockMarkAsRead).toHaveBeenCalledWith("all");
      expect(mockBadgeRefresh).toHaveBeenCalledTimes(1);
    });
  });
});
