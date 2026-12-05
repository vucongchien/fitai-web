import { dayKeyRange, type DayKey, toZonedDayKey } from "@/shared/calendar/day-key";

type SessionTime = { seconds?: bigint | number } | string;

function sessionDayKey(time: SessionTime | undefined, timeZone: string): DayKey | null {
  if (!time) {
    return null;
  }
  if (typeof time === "string") {
    return toZonedDayKey(new Date(time), timeZone);
  }
  if (time.seconds === undefined) {
    return null;
  }
  return toZonedDayKey(new Date(Number(time.seconds) * 1000), timeZone);
}

/** Consecutive calendar days in `timeZone` with a session, ending today or yesterday. */
export function calculateConsecutiveStreakDays(
  sessions: Array<{
    date?: SessionTime;
    startedAt?: SessionTime;
    endedAt?: SessionTime;
  }>,
  timeZone: string,
  now: Date = new Date(),
): number {
  const sessionDays = new Set<DayKey>();
  for (const session of sessions ?? []) {
    const key = sessionDayKey(session.date ?? session.endedAt ?? session.startedAt, timeZone);
    if (key) {
      sessionDays.add(key);
    }
  }

  const todayKey = toZonedDayKey(now, timeZone);
  if (!todayKey || sessionDays.size === 0) {
    return 0;
  }
  const [yesterdayKey] = dayKeyRange(todayKey, 2);
  let cursor = sessionDays.has(todayKey) ? todayKey : yesterdayKey;
  let streak = 0;
  while (cursor && sessionDays.has(cursor)) {
    streak += 1;
    [cursor] = dayKeyRange(cursor, 2);
  }
  return streak;
}
