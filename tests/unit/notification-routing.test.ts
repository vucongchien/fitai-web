import { describe, expect, it } from "vitest";

import {
  getNotificationArtworkKind,
  getNotificationIconType,
  mergeUniqueNotifications,
  resolveNotificationHref,
} from "@/features/notification/model/notification-routing";

describe("resolveNotificationHref", () => {
  it("opens the dashboard from a brand approval instead of the sign-in page", () => {
    expect(resolveNotificationHref({ type: "BRAND_REQUEST_APPROVED", url: "/partner/login" })).toBe(
      "/partner/dashboard?approved=1",
    );
    expect(
      resolveNotificationHref({ type: "BRAND_REQUEST_REJECTED", url: "/partner#register" }),
    ).toBe("/partner#register");
  });

  it("routes workout reminders to /schedule", () => {
    expect(
      resolveNotificationHref({
        eventType: "contracts.core.coaching.v1.event.UpcomingWorkoutReminder",
      }),
    ).toBe("/schedule");
    expect(
      resolveNotificationHref({
        eventType: "contracts.core.coaching.v1.upcomingWorkoutReminder",
      }),
    ).toBe("/schedule");
  });

  it("routes meal reminders to /nutrition", () => {
    expect(
      resolveNotificationHref({
        eventType: "contracts.core.nutrition.v1.event.UpcomingMealReminder",
      }),
    ).toBe("/nutrition");
  });

  it("routes personal record alerts to /profile", () => {
    expect(
      resolveNotificationHref({
        eventType: "contracts.core.workout_execution.v1.event.NewPersonalRecordAchieved",
      }),
    ).toBe("/profile");
  });

  it("prefers explicit safe internal href/route over eventType", () => {
    expect(
      resolveNotificationHref({
        href: "/profile/badges",
        eventType: "contracts.core.workout_execution.v1.event.NewPersonalRecordAchieved",
      }),
    ).toBe("/profile/badges");
  });

  it("rejects external or protocol-relative URLs to prevent open redirects", () => {
    expect(resolveNotificationHref({ href: "https://evil.com" })).toBeNull();
    expect(resolveNotificationHref({ route: "//evil.com/phish" })).toBeNull();
  });

  it("returns null for unknown or empty data", () => {
    expect(resolveNotificationHref(undefined)).toBeNull();
    expect(resolveNotificationHref({})).toBeNull();
    expect(resolveNotificationHref({ eventType: "unknown.event" })).toBeNull();
  });
});

describe("mergeUniqueNotifications", () => {
  it("appends new items while deduplicating existing IDs in order", () => {
    const existing = [
      { id: "n1", title: "First" },
      { id: "n2", title: "Second" },
    ];
    const incoming = [
      { id: "n2", title: "Duplicate Second" },
      { id: "n3", title: "Third" },
    ];

    expect(mergeUniqueNotifications(existing, incoming)).toEqual([
      { id: "n1", title: "First" },
      { id: "n2", title: "Second" },
      { id: "n3", title: "Third" },
    ]);
  });
});

describe("getNotificationIconType", () => {
  it("detects PR notifications from eventType and title", () => {
    expect(
      getNotificationIconType("Kỷ lục cá nhân mới!", {
        eventType: "contracts.core.workout_execution.v1.event.NewPersonalRecordAchieved",
      }),
    ).toBe("pr");
    expect(getNotificationIconType("New PR achieved!", {})).toBe("pr");
  });

  it("detects coach notifications and falls back to plan", () => {
    expect(getNotificationIconType("Coach note", {})).toBe("coach");
    expect(getNotificationIconType("Nhắc nhở bữa ăn", {})).toBe("plan");
  });
});

describe("getNotificationArtworkKind", () => {
  it.each([
    ["contracts.supporting.gamification.v1.event.BadgeUnlocked", "achievement"],
    ["contracts.core.workout_execution.v1.newPersonalRecordAchieved", "pr"],
    ["contracts.core.coaching.v1.event.UpcomingWorkoutReminder", "workout"],
    ["contracts.core.nutrition.v1.event.UpcomingMealReminder", "meal"],
    ["contracts.core.coaching.v1.event.RoadmapInitiated", "plan"],
    ["contracts.supporting.social.v1.event.PostCommented", "comment"],
    ["contracts.core.solo_match.v1.event.SoloMatchRoomReady", "duel"],
  ])("uses the event artwork for %s ahead of title hints", (eventType, kind) => {
    expect.hasAssertions();
    expect(getNotificationArtworkKind("Coach update", { eventType })).toBe(kind);
  });

  it("supports explicit push types, localized titles, and unknown events", () => {
    expect.hasAssertions();
    expect(getNotificationArtworkKind("New update", { type: "USER_FOLLOWED" })).toBe("follow");
    expect(getNotificationArtworkKind("Bạn đã mở khóa huy hiệu")).toBe("achievement");
    expect(getNotificationArtworkKind("Coach note")).toBe("coach");
    expect(getNotificationArtworkKind("New update", { eventType: "unknown.event" })).toBe(
      "general",
    );
  });
});
