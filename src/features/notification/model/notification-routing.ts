import type { NotificationItemDTO } from "@/features/notification/server/notification-actions";
import { PARTNER_APPROVED_HREF } from "@/shared/routing/partner";

export type NotificationIconType = "coach" | "pr" | "plan";

export type NotificationArtworkKind =
  | NotificationIconType
  | "achievement"
  | "workout"
  | "meal"
  | "comment"
  | "follow"
  | "duel"
  | "general";

export interface NotificationItemViewModel {
  id: string;
  icon: NotificationIconType;
  title: string;
  body: string;
  time: string;
  read: boolean;
  data?: Record<string, string>;
}

const EVENT_ROUTE_MAP: Record<string, string> = {
  "contracts.core.coaching.v1.event.UpcomingWorkoutReminder": "/schedule",
  "contracts.core.coaching.v1.upcomingWorkoutReminder": "/schedule",
  "contracts.core.nutrition.v1.event.UpcomingMealReminder": "/nutrition",
  "contracts.core.nutrition.v1.upcomingMealReminder": "/nutrition",
  "contracts.core.workout_execution.v1.event.NewPersonalRecordAchieved": "/profile",
  "contracts.core.workout_execution.v1.newPersonalRecordAchieved": "/profile",
  "contracts.core.coaching.v1.event.RoadmapInitiated": "/roadmap",
  "contracts.core.coaching.v1.event.RoadmapGenerationFailed": "/home",
};

function isSafeInternalPath(value: string): boolean {
  return value.startsWith("/") && !value.startsWith("//");
}

export function resolveNotificationHref(data?: Record<string, string>): string | null {
  if (!data) {
    return null;
  }

  // The backend links approvals to the sign-in page, which is no longer needed.
  if (data.type === "BRAND_REQUEST_APPROVED") {
    return PARTNER_APPROVED_HREF;
  }

  const explicitTarget = data.href || data.route || data.url;
  if (explicitTarget && isSafeInternalPath(explicitTarget)) {
    return explicitTarget;
  }

  if (data.feedItemId) {
    return `/community/posts/${encodeURIComponent(data.feedItemId)}`;
  }

  if (data.type === "USER_FOLLOWED" && data.followerId) {
    return `/community/users/${encodeURIComponent(data.followerId)}`;
  }

  const eventType = data.eventType;
  if (eventType && eventType in EVENT_ROUTE_MAP) {
    return EVENT_ROUTE_MAP[eventType];
  }

  return null;
}

export function mergeUniqueNotifications<T extends { id: string }>(
  existing: T[],
  incoming: T[],
): T[] {
  if (incoming.length === 0) {
    return existing;
  }

  const seen = new Set(existing.map((item) => item.id));
  const merged = [...existing];
  for (const item of incoming) {
    if (!seen.has(item.id)) {
      seen.add(item.id);
      merged.push(item);
    }
  }
  return merged;
}

/** Locale and translated labels for notification timestamps. */
export interface NotificationTimeFormat {
  locale: string;
  justNow: string;
  yesterday: string;
  minutesAgo: (count: number) => string;
  hoursAgo: (count: number) => string;
  daysAgo: (count: number) => string;
}

export function formatNotificationRelativeTime(
  isoString: string,
  format: NotificationTimeFormat,
): string {
  try {
    const date = new Date(isoString);
    if (Number.isNaN(date.getTime())) {
      return isoString;
    }

    const diffMs = Date.now() - date.getTime();
    if (diffMs < 0) {
      return format.justNow;
    }

    const diffMins = Math.floor(diffMs / 60_000);
    const diffHours = Math.floor(diffMs / 3_600_000);
    const diffDays = Math.floor(diffMs / 86_400_000);

    if (diffMins < 1) return format.justNow;
    if (diffMins < 60) return format.minutesAgo(diffMins);
    if (diffHours < 24) return format.hoursAgo(diffHours);
    if (diffDays === 1) return format.yesterday;
    if (diffDays < 7) return format.daysAgo(diffDays);

    return date.toLocaleDateString(format.locale, { month: "short", day: "numeric" });
  } catch {
    return isoString;
  }
}

export function getNotificationIconType(
  title: string,
  data?: Record<string, string>,
): NotificationIconType {
  const type = (data?.type || data?.icon || "").toLowerCase();
  const eventType = (data?.eventType || "").toLowerCase();
  const lowerTitle = title.toLowerCase();

  if (
    type === "pr" ||
    eventType.includes("personalrecord") ||
    lowerTitle.includes("kỷ lục") ||
    lowerTitle.includes("record") ||
    lowerTitle.includes(" pr")
  ) {
    return "pr";
  }

  if (
    type === "coach" ||
    type === "sparkles" ||
    lowerTitle.includes("coach") ||
    lowerTitle.includes("huấn luyện")
  ) {
    return "coach";
  }

  return "plan";
}

const ARTWORK_BY_EVENT = new Map<string, NotificationArtworkKind>([
  ["badgeunlocked", "achievement"],
  ["achievementunlocked", "achievement"],
  ["newpersonalrecordachieved", "pr"],
  ["pr", "pr"],
  ["upcomingworkoutreminder", "workout"],
  ["workoutreminder", "workout"],
  ["upcomingmealreminder", "meal"],
  ["mealreminder", "meal"],
  ["roadmapinitiated", "plan"],
  ["roadmapgenerationfailed", "plan"],
  ["coach", "coach"],
  ["postcommented", "comment"],
  ["userfollowed", "follow"],
  ["solomatchroomready", "duel"],
  ["solomatchstarted", "duel"],
  ["solomatchcompleted", "duel"],
  ["solomatchcancelled", "duel"],
  ["solomatchforfeited", "duel"],
]);

function normalizeEventName(value?: string) {
  return (
    value
      ?.split(".")
      .at(-1)
      ?.toLowerCase()
      .replace(/[^a-z0-9]/gu, "") ?? ""
  );
}

export function getNotificationArtworkKind(
  title: string,
  data?: Record<string, string>,
): NotificationArtworkKind {
  const eventKind =
    ARTWORK_BY_EVENT.get(normalizeEventName(data?.eventType)) ??
    ARTWORK_BY_EVENT.get(normalizeEventName(data?.type));
  if (eventKind) return eventKind;
  if (data?.badgeCode) return "achievement";

  const label = title.toLowerCase();
  if (/(?:achievement unlocked|badge unlocked|huy hiệu)/u.test(label)) return "achievement";
  if (/(?:workout reminder|nhắc.*tập)/u.test(label)) return "workout";
  if (/(?:meal reminder|bữa ăn)/u.test(label)) return "meal";
  if (/(?:comment|bình luận)/u.test(label)) return "comment";
  if (/(?:new follower|followed you|theo dõi)/u.test(label)) return "follow";
  if (/(?:solo match|duel|đối kháng)/u.test(label)) return "duel";
  if (/(?:roadmap|training plan|lộ trình)/u.test(label)) return "plan";

  const icon = getNotificationIconType(title, data);
  return icon === "plan" ? "general" : icon;
}

export function mapNotificationDtoToViewModel(
  item: NotificationItemDTO,
  timeFormat: NotificationTimeFormat,
): NotificationItemViewModel {
  return {
    id: item.id,
    icon: getNotificationIconType(item.title, item.data),
    title: item.title,
    body: item.body,
    time: formatNotificationRelativeTime(item.createdAt, timeFormat),
    read: item.isRead,
    data: item.data,
  };
}
