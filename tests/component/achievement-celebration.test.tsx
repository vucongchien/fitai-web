import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import type { MessagePayload } from "firebase/messaging";
import { NextIntlClientProvider } from "next-intl";
import { expect, it, vi } from "vitest";

import { badgeAnnouncements } from "@/shared/push/badge-announcements";
import { ForegroundPushListener } from "@/shared/push/foreground-push-listener";

import common from "../../messages/en/common.json";

const mocks = vi.hoisted(() => ({
  receive: undefined as ((message: MessagePayload) => void) | undefined,
  push: vi.fn(),
  refresh: vi.fn(),
  markRead: vi.fn().mockResolvedValue(undefined),
  showToast: vi.fn(),
}));

vi.mock("firebase/messaging", () => ({
  onMessage: (_messaging: unknown, receive: (message: MessagePayload) => void) => {
    mocks.receive = receive;
  },
}));
vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: mocks.push, refresh: mocks.refresh }),
}));
vi.mock("@tanstack/react-query", () => ({
  useQueryClient: () => ({ invalidateQueries: vi.fn() }),
}));
vi.mock("@/shared/push/firebase-app", () => ({ getMessagingIfSupported: async () => ({}) }));
vi.mock("@/shared/push/use-push-registration", () => ({ usePushRegistration: () => undefined }));
vi.mock("@/features/notification/server/notification-actions", () => ({
  markNotificationAsReadAction: mocks.markRead,
}));
vi.mock("@/shared/ui/header-actions", () => ({ notificationBadgeStore: { refresh: vi.fn() } }));
vi.mock("@/shared/ui/side-panel/quick-notifications-pane", () => ({
  notificationListStore: { refresh: vi.fn(), markReadOptimistic: vi.fn() },
}));
vi.mock("@/shared/ui/toast", () => ({ toast: { info: mocks.showToast } }));

it("queues new badges separately and opens achievements when selected", async () => {
  render(
    <NextIntlClientProvider locale="en" messages={{ common }}>
      <ForegroundPushListener />
    </NextIntlClientProvider>,
  );

  await waitFor(() => expect(mocks.receive).toBeDefined());
  act(() => {
    mocks.receive?.({
      messageId: "other-notification",
      data: { title: "Xem huy hiệu của bạn" },
    });
    const firstBadge = {
      messageId: "badge-unlock-notification",
      data: {
        eventType: "contracts.supporting.gamification.v1.badgeUnlocked",
        notificationId: "achievement-1",
        title: "New Badge Unlocked!",
        badgeName: "First Workout",
      },
    };
    mocks.receive?.(firstBadge);
    mocks.receive?.({
      messageId: "second-badge-unlock-notification",
      data: { ...firstBadge.data, notificationId: "achievement-2", badgeName: "Rising Rookie" },
    });
    mocks.receive?.(firstBadge);
  });

  expect(screen.getByRole("heading", { name: "First Workout" })).toBeVisible();
  const mascot = screen.getByRole("complementary").querySelector("img");
  expect(mascot).toHaveAttribute("draggable", "false");
  expect(mascot).toHaveAttribute("loading", "eager");
  expect(mascot).toHaveAttribute("src", expect.stringContaining("/achievement.webp"));
  expect(mascot).toHaveClass("pointer-events-none", "select-none");
  expect(mocks.showToast).toHaveBeenCalledExactlyOnceWith(
    "Xem huy hiệu của bạn",
    expect.objectContaining({ image: expect.stringContaining("/achievement.webp") }),
  );
  expect(screen.getByRole("status")).toHaveTextContent("New Badge Unlocked! First Workout");

  fireEvent.click(screen.getByRole("button", { name: "View achievements" }));
  expect(mocks.push).toHaveBeenCalledWith("/profile/badges");
  expect(mocks.markRead).toHaveBeenCalledWith("achievement-1");
  expect(screen.getByRole("heading", { name: "Rising Rookie" })).toBeVisible();
  fireEvent.click(screen.getByRole("button", { name: "Dismiss achievement celebration" }));
  expect(screen.queryByRole("complementary", { name: "New Badge Unlocked!" })).toBeNull();
});

it("stays quiet about a badge the rewards screen already announced", async () => {
  badgeAnnouncements.claim("LEVEL_10", "rewards:session-1");
  render(
    <NextIntlClientProvider locale="en" messages={{ common }}>
      <ForegroundPushListener />
    </NextIntlClientProvider>,
  );
  await waitFor(() => expect(mocks.receive).toBeDefined());
  act(() => {
    mocks.receive?.({
      messageId: "level-badge",
      data: {
        badgeCode: "LEVEL_10",
        badgeName: "Rising Rookie",
        eventType: "contracts.supporting.gamification.v1.badgeUnlocked",
        notificationId: "achievement-3",
        title: "New Badge Unlocked!",
      },
    } as unknown as MessagePayload);
  });

  expect(screen.queryByRole("heading", { name: "Rising Rookie" })).toBeNull();
});
