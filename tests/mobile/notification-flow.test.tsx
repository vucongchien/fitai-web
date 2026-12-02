import { create } from "@bufbuild/protobuf";
import { Code, ConnectError } from "@connectrpc/connect";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import {
  GetNotificationSettingsResponseSchema,
  ListNotificationsResponseSchema,
  MarkNotificationAsReadResponseSchema,
  UpdateNotificationSettingsResponseSchema,
  type UpdateNotificationSettingsResponse,
} from "../../src/shared/api/gen/contracts/generic/notification/v1/message/notification_messages_pb";
import {
  GetGlobalLeaderboardResponseSchema,
  GetMyBadgesResponseSchema,
  GetMyXpResponseSchema,
  GetStreakResponseSchema,
  GetWalletResponseSchema,
} from "../../src/shared/api/gen/contracts/supporting/gamification/v1/message/gamification_messages_pb";

const mocks = vi.hoisted(() => ({
  list: vi.fn(),
  mark: vi.fn(),
  getSettings: vi.fn(),
  saveSettings: vi.fn(),
  xp: vi.fn(),
  streak: vi.fn(),
  wallet: vi.fn(),
  badges: vi.fn(),
  leaderboard: vi.fn(),
  push: vi.fn(),
  controller: new AbortController(),
  signal: new AbortController().signal,
}));
vi.mock("../../apps/mobile/src/notifications/native-push", () => ({
  nativePushConfigured: false,
  pushSession: { disable: vi.fn() },
}));
vi.mock("../../apps/mobile/src/notifications/push-settings", () => ({ PushSettings: () => null }));
vi.mock("../../apps/mobile/src/auth/provider", () => ({
  useAuth: () => ({ userId: "athlete", sessionKey: "athlete:1", accountSignal: mocks.signal }),
  useClients: () => ({
    notifications: {
      listNotifications: mocks.list,
      markNotificationAsRead: mocks.mark,
      getNotificationSettings: mocks.getSettings,
      updateNotificationSettings: mocks.saveSettings,
    },
    gamification: {
      getMyXp: mocks.xp,
      getStreak: mocks.streak,
      getWallet: mocks.wallet,
      getMyBadges: mocks.badges,
      getGlobalLeaderboard: mocks.leaderboard,
    },
  }),
}));
vi.mock("expo-router", () => ({ router: { push: mocks.push } }));
vi.mock("react-native", () => ({
  View: ({ children }: { children: ReactNode }) => <div>{children}</div>,
  Text: ({ children }: { children: ReactNode }) => <span>{children}</span>,
  StyleSheet: { create: <T,>(styles: T) => styles },
  Switch: ({
    accessibilityLabel,
    value,
    onValueChange,
    disabled,
  }: {
    accessibilityLabel: string;
    value: boolean;
    onValueChange(value: boolean): void;
    disabled: boolean;
  }) => (
    <input
      type="checkbox"
      aria-label={accessibilityLabel}
      checked={value}
      disabled={disabled}
      onChange={(event) => onValueChange(event.target.checked)}
    />
  ),
}));
vi.mock("../../apps/mobile/src/ui/primitives", () => ({
  Screen: ({ title, children }: { title: string; children: ReactNode }) => (
    <section>
      <h1>{title}</h1>
      {children}
    </section>
  ),
  Body: ({ children }: { children: ReactNode }) => <p>{children}</p>,
  ErrorMessage: ({ children }: { children: ReactNode }) => <p role="alert">{children}</p>,
  Loading: ({ label }: { label: string }) => <p>{label}</p>,
  Action: ({
    title,
    onPress,
    disabled,
  }: {
    title: string;
    onPress(): void;
    disabled?: boolean;
  }) => (
    <button onClick={onPress} disabled={disabled}>
      {title}
    </button>
  ),
  Field: ({
    label,
    value,
    onChangeText,
    editable,
  }: {
    label: string;
    value: string;
    onChangeText(value: string): void;
    editable?: boolean;
  }) => (
    <label>
      {label}
      <input
        aria-label={label}
        value={value}
        disabled={editable === false}
        onChange={(event) => onChangeText(event.target.value)}
      />
    </label>
  ),
  colors: { blue: "#4B57F2", border: "#C9CDD1" },
  styles: { label: {}, row: {}, rowTitle: {} },
}));
vi.mock("../../apps/mobile/src/ui/list-screen", () => ({
  ListScreen: <T,>({
    title,
    children,
    data,
    renderItem,
    ListFooterComponent,
  }: {
    title: string;
    children: ReactNode;
    data: T[];
    renderItem(input: { item: T }): ReactNode;
    ListFooterComponent?: ReactNode;
  }) => (
    <section>
      <h1>{title}</h1>
      {children}
      {data.map((item, index) => (
        <div key={index}>{renderItem({ item })}</div>
      ))}
      {ListFooterComponent}
    </section>
  ),
}));

import AchievementsScreen from "../../apps/mobile/src/app/achievements";
import LeaderboardScreen from "../../apps/mobile/src/app/leaderboard";
import NotificationSettingsScreen from "../../apps/mobile/src/app/notification-settings";
import NotificationsScreen from "../../apps/mobile/src/app/notifications";

function mount(child: ReactNode) {
  const cache = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  render(<QueryClientProvider client={cache}>{child}</QueryClientProvider>);
  return cache;
}
const preferences = () =>
  create(GetNotificationSettingsResponseSchema, {
    userId: "athlete",
    enablePush: true,
    quietHoursStart: "22:00",
    quietHoursEnd: "07:00",
  });
beforeEach(() => {
  vi.resetAllMocks();
  mocks.controller = new AbortController();
  mocks.signal = mocks.controller.signal;
  mocks.getSettings.mockResolvedValue(preferences());
});
afterEach(cleanup);

describe("notification inbox", () => {
  it("loads overlapping pages, translates supported destinations and confirms read state from the server", async () => {
    const unread = {
      notificationId: "one",
      title: "Your plan is ready",
      body: "Open your plan.",
      data: { url: "/roadmap" },
    };
    mocks.list
      .mockResolvedValueOnce(
        create(ListNotificationsResponseSchema, { notifications: [unread], totalCount: 2 }),
      )
      .mockResolvedValueOnce(
        create(ListNotificationsResponseSchema, {
          notifications: [unread, { notificationId: "two", title: "Second message" }],
          totalCount: 2,
        }),
      )
      .mockResolvedValue(
        create(ListNotificationsResponseSchema, {
          notifications: [{ ...unread, isRead: true }],
          totalCount: 1,
        }),
      );
    mocks.mark.mockResolvedValue(create(MarkNotificationAsReadResponseSchema, { success: true }));
    mount(<NotificationsScreen />);
    await screen.findByText("Your plan is ready");
    fireEvent.click(screen.getByText("Open related page"));
    expect(mocks.push).toHaveBeenCalledWith("/roadmap");
    fireEvent.click(screen.getByText("Load more notifications"));
    await screen.findByText("Second message");
    expect(screen.getAllByText("Your plan is ready")).toHaveLength(1);
    expect(mocks.list.mock.calls[1][0]).toEqual({ limit: 20, offset: 1 });
    fireEvent.click(screen.getAllByText("Mark as read")[0]);
    await waitFor(() =>
      expect(mocks.mark).toHaveBeenCalledWith(
        { notificationId: "one" },
        { signal: expect.any(AbortSignal) },
      ),
    );
    await waitFor(() => expect(screen.queryByText("Mark as read")).not.toBeInTheDocument());
  });
  it("keeps a rejected or unknown read result unresolved and never automatically replays the write", async () => {
    mocks.list.mockResolvedValue(
      create(ListNotificationsResponseSchema, {
        notifications: [{ notificationId: "one", title: "Message", body: "Kept unread" }],
        totalCount: 1,
      }),
    );
    mocks.mark.mockRejectedValue(new ConnectError("response lost", Code.Unavailable));
    mount(<NotificationsScreen />);
    await screen.findByText("Message");
    fireEvent.click(screen.getByText("Mark all as read"));
    await screen.findByText(/Read status could not be confirmed/);
    expect(mocks.mark).toHaveBeenCalledTimes(1);
    expect(mocks.mark.mock.calls[0][0]).toEqual({ notificationId: "all" });
    expect(screen.getByText("Mark as read")).toBeInTheDocument();
  });
  it("distinguishes fetch failure from an empty inbox", async () => {
    mocks.list
      .mockRejectedValueOnce(new ConnectError("offline", Code.Unavailable))
      .mockResolvedValue(create(ListNotificationsResponseSchema));
    mount(<NotificationsScreen />);
    await screen.findByText(/Could not load notifications/);
    expect(screen.queryByText(/No notifications yet/)).not.toBeInTheDocument();
    fireEvent.click(screen.getByText("Reload notifications"));
    await screen.findByText(/No notifications yet/);
  });
});

describe("notification preference writes", () => {
  it("keeps edits through background refresh, saves explicit false values, and clears saved feedback after editing", async () => {
    mocks.saveSettings.mockResolvedValue(
      create(UpdateNotificationSettingsResponseSchema, { success: true }),
    );
    const cache = mount(<NotificationSettingsScreen />);
    const start = await screen.findByLabelText("Quiet hours start (HH:MM)");
    fireEvent.change(start, { target: { value: "21:00" } });
    await act(async () => {
      await cache.invalidateQueries({ queryKey: ["athlete:1", "notification-settings"] });
    });
    expect(start).toHaveValue("21:00");
    fireEvent.click(screen.getByLabelText("Push notifications"));
    fireEvent.click(screen.getByText("Save notification preferences"));
    await screen.findByText("Your notification preferences were saved.");
    expect(mocks.saveSettings.mock.calls[0][0]).toMatchObject({
      enablePush: false,
      quietHoursStart: "21:00",
    });
    fireEvent.change(start, { target: { value: "20:00" } });
    expect(screen.queryByText("Your notification preferences were saved.")).not.toBeInTheDocument();
  });
  it("preserves edits after a failed reload and resets them only on a successful explicit reload", async () => {
    mocks.getSettings
      .mockResolvedValueOnce(preferences())
      .mockRejectedValueOnce(new ConnectError("offline", Code.Unavailable))
      .mockResolvedValue(preferences());
    mount(<NotificationSettingsScreen />);
    const field = await screen.findByLabelText("Quiet hours start (HH:MM)");
    fireEvent.change(field, { target: { value: "21:00" } });
    fireEvent.click(screen.getByText("Reload saved preferences and discard edits"));
    await screen.findByText(/Your edits have been kept/);
    expect(field).toHaveValue("21:00");
    fireEvent.click(screen.getByText("Reload saved preferences and discard edits"));
    await waitFor(() =>
      expect(screen.getByLabelText("Quiet hours start (HH:MM)")).toHaveValue("22:00"),
    );
  });
  it("locks an unknown write until a fresh explicit read and ignores late replies after the account ends", async () => {
    mocks.saveSettings.mockRejectedValue(new ConnectError("response lost", Code.Unavailable));
    mount(<NotificationSettingsScreen />);
    await screen.findByLabelText("Push notifications");
    fireEvent.click(screen.getByText("Save notification preferences"));
    await screen.findByText(/The response was lost/);
    expect(screen.getByText("Save notification preferences")).toBeDisabled();
    expect(mocks.saveSettings).toHaveBeenCalledTimes(1);
    fireEvent.click(screen.getByText("Reload saved preferences and discard edits"));
    await waitFor(() => expect(screen.getByText("Save notification preferences")).toBeEnabled());
    const deferred = Promise.withResolvers<UpdateNotificationSettingsResponse>();
    mocks.saveSettings.mockReturnValueOnce(deferred.promise);
    fireEvent.click(screen.getByText("Save notification preferences"));
    const captured = mocks.saveSettings.mock.calls.at(-1)?.[1].signal as AbortSignal;
    mocks.controller.abort();
    expect(captured.aborted).toBe(true);
    deferred.resolve(create(UpdateNotificationSettingsResponseSchema, { success: true }));
    await act(async () => {
      await deferred.promise;
    });
    expect(screen.queryByText("Your notification preferences were saved.")).not.toBeInTheDocument();
  });
  it("rejects a foreign preferences response", async () => {
    mocks.getSettings.mockResolvedValue(
      create(GetNotificationSettingsResponseSchema, { userId: "other-account" }),
    );
    mount(<NotificationSettingsScreen />);
    await screen.findByText("Could not load your saved preferences.");
    expect(screen.queryByLabelText("Push notifications")).not.toBeInTheDocument();
  });
});

describe("achievement data", () => {
  it("keeps 64-bit amounts lossless and distinguishes locked badges", async () => {
    mocks.xp.mockResolvedValue(
      create(GetMyXpResponseSchema, {
        xpSummary: { userId: "athlete", xp: 9007199254740993n, level: 4, xpToNextLevel: 15n },
      }),
    );
    mocks.streak.mockResolvedValue(
      create(GetStreakResponseSchema, {
        streakSummary: {
          userId: "athlete",
          currentStreak: 3,
          longestStreak: 8,
          isActiveToday: true,
        },
      }),
    );
    mocks.wallet.mockResolvedValue(
      create(GetWalletResponseSchema, { userId: "athlete", balance: 9007199254740995n }),
    );
    mocks.badges.mockResolvedValue(
      create(GetMyBadgesResponseSchema, {
        totalAvailable: 2,
        totalUnlocked: 1,
        badges: [
          {
            badgeCode: "FIRST",
            name: "First workout",
            description: "Complete a workout",
            isUnlocked: true,
          },
          {
            badgeCode: "SEVEN",
            name: "Seven active days",
            description: "Build your rhythm",
            isUnlocked: false,
          },
        ],
      }),
    );
    mount(<AchievementsScreen />);
    await screen.findByText(/9007199254740993 XP/);
    expect(screen.getByText("FitCoins: 9007199254740995")).toBeInTheDocument();
    expect(screen.getByText(/Not unlocked yet/)).toBeInTheDocument();
    expect(screen.getByText(/1 of 2 badges unlocked/)).toBeInTheDocument();
  });
  it("reports independent failures without inventing zero balances or badge totals", async () => {
    for (const method of [mocks.xp, mocks.streak, mocks.wallet, mocks.badges])
      method.mockRejectedValue(new ConnectError("offline", Code.Unavailable));
    mount(<AchievementsScreen />);
    await screen.findByText("XP could not be loaded.");
    expect(screen.getByText("Your coin balance could not be loaded.")).toBeInTheDocument();
    expect(screen.queryByText(/FitCoins: 0/)).not.toBeInTheDocument();
    expect(screen.queryByText(/0 of 0 badges/)).not.toBeInTheDocument();
  });
  it("shows personal standing even outside the top list", async () => {
    mocks.leaderboard.mockResolvedValue(
      create(GetGlobalLeaderboardResponseSchema, {
        topEntries: [{ userId: "leader", displayName: "Leader", rank: 1, xp: 200n, level: 2 }],
        myStanding: { userId: "athlete", rank: 75, xp: 10n, level: 1 },
      }),
    );
    mount(<LeaderboardScreen />);
    await screen.findByText("Rank 75 · 10 XP · Level 1");
    expect(screen.getByText("1. Leader")).toBeInTheDocument();
    expect(mocks.leaderboard.mock.calls[0][0]).toEqual({ limit: 50 });
  });
});
