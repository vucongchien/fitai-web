// @vitest-environment node
import { create } from "@bufbuild/protobuf";
import {
  ListNotificationsResponseSchema,
  NotificationItemSchema,
} from "@fitai/contracts/contracts/generic/notification/v1/message/notification_messages_pb";
import { describe, expect, it, vi } from "vitest";

import {
  nextNotificationOffset,
  notificationSettings,
  notificationTarget,
  uniqueNotifications,
} from "../../apps/mobile/src/notifications/model";
import { notificationQuery } from "../../apps/mobile/src/notifications/queries";

const sessionId = "fcbe4269-9af4-4ae6-80a4-bd6f9d2c561f";

describe("mobile notification navigation", () => {
  it.each([
    ["/home", "/"],
    ["/roadmap", "/roadmap"],
    ["/schedule", "/schedule"],
    ["/nutrition", "/nutrition"],
    ["/progress", "/progress"],
    ["/profile/badges", "/achievements"],
    ["/leaderboard", "/leaderboard"],
    ["/community", "/community"],
    ["/profile/friends", "/friends"],
  ])("translates the supported web destination %s", (url, expected) => {
    expect(notificationTarget({ url })).toBe(expected);
  });
  it("opens the check-in controls when the web target is home", () => {
    expect(notificationTarget({ url: "/home", checkInId: "check-in" })).toBe("/schedule");
  });
  it("translates community post/member links to native routes", () => {
    expect(notificationTarget({ url: `/community/posts/${sessionId}` })).toEqual({
      pathname: "/post/[postId]",
      params: { postId: sessionId },
    });
    expect(notificationTarget({ url: `/community/users/${sessionId}` })).toEqual({
      pathname: "/person/[userId]",
      params: { userId: sessionId },
    });
  });
  it("distinguishes a plan ID from a workout execution ID", () => {
    expect(notificationTarget({ href: `/roadmap/${sessionId}` })).toEqual({
      pathname: "/plan/[planId]",
      params: { planId: sessionId },
    });
    expect(notificationTarget({ route: `/workouts/live/${sessionId}` })).toEqual({
      pathname: "/session/[sessionId]",
      params: { sessionId },
    });
    expect(notificationTarget({ url: `/workouts/live/${sessionId}/summary` })).toEqual({
      pathname: "/summary/[sessionId]",
      params: { sessionId },
    });
  });
  it.each([
    "https://evil.invalid",
    "//evil.invalid",
    "/\\evil.invalid",
    "fitai://profile",
    "/profile?redirect=//evil.invalid",
    "/profile#x",
    "/admin",
    "/partner",
    "/community/posts/unsupported",
    "/roadmap/../../profile",
    "/roadmap/%2fprofile",
    "/workouts/live/not-a-uuid",
    "/schedule/",
    "__proto__",
    "constructor",
  ])("keeps unrecognized/untrusted targets inert: %s", (href) => {
    expect(
      notificationTarget({ href, eventType: "contracts.core.coaching.v1.event.RoadmapInitiated" }),
    ).toBeUndefined();
  });
  it("accepts current and legacy event casing without an explicit target", () => {
    expect(
      notificationTarget({ eventType: "contracts.core.coaching.v1.event.UpcomingWorkoutReminder" }),
    ).toBe("/schedule");
    expect(
      notificationTarget({ eventType: "contracts.core.nutrition.v1.upcomingMealReminder" }),
    ).toBe("/nutrition");
    expect(
      notificationTarget({
        eventType: "contracts.core.workout_execution.v1.event.NewPersonalRecordAchieved",
      }),
    ).toBe("/progress");
    expect(notificationTarget({ eventType: "unrecognized" })).toBeUndefined();
    expect(notificationTarget({})).toBeUndefined();
  });
});

describe("notification pages", () => {
  it("advances by raw rows returned and stops on an empty or final page", () => {
    expect(nextNotificationOffset(20, 0, 23)).toBe(20);
    expect(nextNotificationOffset(3, 20, 23)).toBeUndefined();
    expect(nextNotificationOffset(0, 20, 100)).toBeUndefined();
    expect(nextNotificationOffset(10, 0, 100)).toBe(10);
  });
  it("deduplicates overlapping pages and keeps the latest server read status", () => {
    const first = create(NotificationItemSchema, { notificationId: "one", isRead: false });
    const second = create(NotificationItemSchema, { notificationId: "two" });
    const updated = create(NotificationItemSchema, { notificationId: "one", isRead: true });
    expect(uniqueNotifications([first, second, updated])).toEqual([updated, second]);
    expect(first.isRead).toBe(false);
  });
  it("scopes cache entries to the account generation and forwards query cancellation", async () => {
    const listNotifications = vi.fn().mockResolvedValue(create(ListNotificationsResponseSchema));
    const signal = new AbortController().signal;
    const query = notificationQuery({ notifications: { listNotifications } }, "athlete:4");
    expect(query.queryKey).toEqual(["athlete:4", "notifications"]);
    await query.queryFn({ pageParam: 20, signal });
    expect(listNotifications).toHaveBeenCalledWith({ limit: 20, offset: 20 }, { signal });
  });
});

describe("notification preferences", () => {
  const initial = {
    enablePush: true,
    enableEmail: false,
    enableSms: false,
    quietHoursStart: "",
    quietHoursEnd: "",
  };
  it("allows disabled quiet hours, valid cross-midnight hours and explicit channel false values", () => {
    expect(notificationSettings(initial)).toEqual(initial);
    expect(
      notificationSettings({
        ...initial,
        enablePush: false,
        quietHoursStart: " 22:00 ",
        quietHoursEnd: "07:00",
      }),
    ).toEqual({
      ...initial,
      enablePush: false,
      quietHoursStart: "22:00",
      quietHoursEnd: "07:00",
    });
  });
  it.each(["24:00", "12:60", "7:00", "00:0", "-1:00", "12:30:00"])(
    "rejects invalid time %s",
    (time) => {
      expect(() =>
        notificationSettings({ ...initial, quietHoursStart: time, quietHoursEnd: "07:00" }),
      ).toThrow();
    },
  );
  it("rejects one-sided quiet hours", () => {
    expect(() => notificationSettings({ ...initial, quietHoursStart: "22:00" })).toThrow(/both/);
    expect(() => notificationSettings({ ...initial, quietHoursEnd: "07:00" })).toThrow(/both/);
  });
});
