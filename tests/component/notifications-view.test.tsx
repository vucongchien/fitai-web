import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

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

vi.mock("next-intl", () => ({
  useTranslations: () => (key: string) => key,
  useLocale: () => "en",
}));

vi.mock("@/shared/ui/pull-to-refresh", () => ({
  PullToRefresh: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
}));

vi.mock("@/shared/ui/header-actions", () => ({
  HeaderActions: () => <div data-testid="header-actions" />,
}));

import { NotificationsView } from "@/features/notification/ui/notifications-view";

describe("NotificationsView", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("renders empty state when there are no notifications", () => {
    render(<NotificationsView initialNotifications={[]} />);
    expect(screen.getByText(/No notifications yet/i)).toBeInTheDocument();
  });
});
