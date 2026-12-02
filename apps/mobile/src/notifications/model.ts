import type {
  GetNotificationSettingsResponse,
  NotificationItem,
} from "@fitai/contracts/contracts/generic/notification/v1/message/notification_messages_pb";

type Destination =
  | "/"
  | "/schedule"
  | "/nutrition"
  | "/roadmap"
  | "/progress"
  | "/profile"
  | "/achievements"
  | "/leaderboard"
  | "/community"
  | "/friends"
  | "/arena";
export type NotificationTarget =
  | Destination
  | {
      pathname: "/plan/[planId]";
      params: { planId: string };
    }
  | {
      pathname: "/session/[sessionId]" | "/summary/[sessionId]";
      params: { sessionId: string };
    }
  | { pathname: "/post/[postId]"; params: { postId: string } }
  | { pathname: "/person/[userId]"; params: { userId: string } }
  | { pathname: "/invite/[code]"; params: { code: string } }
  | { pathname: "/match/[matchId]"; params: { matchId: string } };

const paths: Record<string, Destination> = {
  "/": "/",
  "/home": "/",
  "/schedule": "/schedule",
  "/nutrition": "/nutrition",
  "/roadmap": "/roadmap",
  "/progress": "/progress",
  "/profile": "/profile",
  "/profile/badges": "/achievements",
  "/leaderboard": "/leaderboard",
  "/community": "/community",
  "/challenge": "/arena",
  "/profile/friends": "/friends",
};
const events: Record<string, Destination> = {
  UpcomingWorkoutReminder: "/schedule",
  UpcomingMealReminder: "/nutrition",
  NewPersonalRecordAchieved: "/progress",
  RoadmapInitiated: "/roadmap",
  RoadmapGenerationFailed: "/",
  CheckInProposed: "/schedule",
};
const uuid = "[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}";
const planPath = new RegExp(`^/roadmap/(${uuid})$`);
const workoutPath = new RegExp(`^/workouts/live/(${uuid})(/summary|/stopped)?$`);
const postPath = new RegExp(`^/community/posts/(${uuid})$`);
const personPath = new RegExp(`^/community/users/(${uuid})$`);

export function notificationTarget(data: NotificationItem["data"]): NotificationTarget | undefined {
  const explicit = data.href || data.route || data.url;
  if (explicit) {
    if (data.checkInId && explicit === "/home") return "/schedule";
    if (Object.hasOwn(paths, explicit)) return paths[explicit];
    const invite = /^\/challenge\/invite\/([ABCDEFGHJKLMNPQRSTUVWXYZ23456789]{8})$/.exec(explicit);
    if (invite) return { pathname: "/invite/[code]", params: { code: invite[1]! } };
    const match = new RegExp(`^/challenge/(${uuid})(?:/result)?$`).exec(explicit);
    if (match) return { pathname: "/match/[matchId]", params: { matchId: match[1]! } };
    const post = postPath.exec(explicit);
    if (post) return { pathname: "/post/[postId]", params: { postId: post[1] } };
    const person = personPath.exec(explicit);
    if (person) return { pathname: "/person/[userId]", params: { userId: person[1] } };
    const plan = planPath.exec(explicit);
    if (plan) return { pathname: "/plan/[planId]", params: { planId: plan[1] } };
    const workout = workoutPath.exec(explicit);
    if (workout)
      return {
        pathname: workout[2] ? "/summary/[sessionId]" : "/session/[sessionId]",
        params: { sessionId: workout[1] },
      };
    return undefined;
  }
  const event = data.eventType?.split(".").at(-1);
  if (!event) return undefined;
  const canonical = event[0].toUpperCase() + event.slice(1);
  return Object.hasOwn(events, canonical) ? events[canonical] : undefined;
}

export function uniqueNotifications(items: NotificationItem[]) {
  return Array.from(new Map(items.map((item) => [item.notificationId, item])).values());
}

export function nextNotificationOffset(returned: number, offset: number, total: number) {
  return returned > 0 && offset + returned < total ? offset + returned : undefined;
}

export type NotificationSettings = Pick<
  GetNotificationSettingsResponse,
  "enablePush" | "enableEmail" | "enableSms" | "quietHoursStart" | "quietHoursEnd"
>;

export function notificationSettings(input: NotificationSettings): NotificationSettings {
  const start = input.quietHoursStart.trim();
  const end = input.quietHoursEnd.trim();
  const time = /^([01]\d|2[0-3]):[0-5]\d$/;
  if ((start && !time.test(start)) || (end && !time.test(end)))
    throw new Error("Enter quiet hours as HH:MM, for example 22:00.");
  if (Boolean(start) !== Boolean(end))
    throw new Error("Enter both quiet-hour times, or clear both to disable quiet hours.");
  return {
    enablePush: input.enablePush,
    enableEmail: input.enableEmail,
    enableSms: input.enableSms,
    quietHoursStart: start,
    quietHoursEnd: end,
  };
}
