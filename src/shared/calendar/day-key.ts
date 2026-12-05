// Calendar-day keys keep week boundaries consistent across the app and BFF.

export type DayKey = string;

export interface TimestampLike {
  seconds: bigint | number;
}

export interface CalendarDateLike {
  day: number;
  month: number;
  year: number;
}

function pad(value: number) {
  return String(value).padStart(2, "0");
}

// Training and meal days follow Vietnam wall-clock time (Asia/Ho_Chi_Minh), matching the backend
// week boundaries. Vietnam stays at UTC+7 all year with no daylight saving, so shifting is exact.
const APP_UTC_OFFSET_MS = 7 * 60 * 60 * 1000;

function toAppWallClock(date: Date): Date {
  return new Date(date.getTime() + APP_UTC_OFFSET_MS);
}

/** Formats a `Date` as the day key of its Vietnam calendar day. */
export function toZonedDayKey(date: Date): DayKey | null {
  if (Number.isNaN(date.getTime())) {
    return null;
  }
  return toDayKey(toAppWallClock(date));
}

/** Formats a `Date` as a UTC day key. */
export function toDayKey(date: Date): DayKey | null {
  if (Number.isNaN(date.getTime())) {
    return null;
  }
  return `${date.getUTCFullYear()}-${pad(date.getUTCMonth() + 1)}-${pad(date.getUTCDate())}`;
}

/** `google.protobuf.Timestamp` → day key. */
export function dayKeyFromTimestamp(timestamp: TimestampLike | undefined): DayKey | null {
  if (!timestamp) {
    return null;
  }
  const seconds = Number(timestamp.seconds);
  if (!Number.isFinite(seconds)) {
    return null;
  }
  return toDayKey(new Date(seconds * 1000));
}

/** `google.type.Date` → day key. Guards the proto default of all-zero fields. */
export function dayKeyFromCalendarDate(date: CalendarDateLike | undefined): DayKey | null {
  if (!date || !date.year || !date.month || !date.day) {
    return null;
  }
  return `${date.year}-${pad(date.month)}-${pad(date.day)}`;
}

// An explicit UTC marker or offset means the backend sent an instant (e.g. "2026-12-04T23:30:00Z"),
// which must be read in Vietnam time; anything else is already wall-clock text.
function parseInstant(loggedAt: string): Date | null {
  if (
    !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2}(\.\d+)?)?(Z|[+-]\d{2}:?\d{2})$/i.test(loggedAt.trim())
  ) {
    return null;
  }
  const parsed = new Date(loggedAt);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
}

/** Vietnam calendar day of a logged-at instant; wall-clock strings keep their leading date. */
export function dayKeyFromLoggedAt(loggedAt: string | undefined): DayKey | null {
  if (!loggedAt) {
    return null;
  }

  const instant = parseInstant(loggedAt);
  if (instant) {
    return toZonedDayKey(instant);
  }

  const leading = /^(\d{4}-\d{2}-\d{2})/.exec(loggedAt.trim());
  return leading?.[1] ?? null;
}

/** Vietnam minutes since midnight, for ordering a day's meals. Unparseable values sort last. */
export function minutesOfDay(loggedAt: string | undefined): number {
  if (!loggedAt) {
    return Number.MAX_SAFE_INTEGER;
  }

  const instant = parseInstant(loggedAt);
  if (instant) {
    const wallClock = toAppWallClock(instant);
    return wallClock.getUTCHours() * 60 + wallClock.getUTCMinutes();
  }

  const clock = /(\d{1,2}):(\d{2})/.exec(loggedAt);
  if (!clock) {
    return Number.MAX_SAFE_INTEGER;
  }
  return Number(clock[1]) * 60 + Number(clock[2]);
}

/** Formats a logged-at value as a Vietnam clock label, e.g. "07:30". */
export function clockLabel(loggedAt: string | undefined): string | null {
  const minutes = minutesOfDay(loggedAt);
  if (minutes === Number.MAX_SAFE_INTEGER) {
    return null;
  }
  return `${pad(Math.floor(minutes / 60))}:${pad(minutes % 60)}`;
}

/** Inclusive list of day keys ending at `endKey`, oldest first. */
export function dayKeyRange(endKey: DayKey, length: number): DayKey[] {
  const end = new Date(`${endKey}T00:00:00Z`);
  if (Number.isNaN(end.getTime()) || length <= 0) {
    return [];
  }

  const keys: DayKey[] = [];
  for (let offset = length - 1; offset >= 0; offset -= 1) {
    const day = new Date(end);
    day.setUTCDate(day.getUTCDate() - offset);
    const key = toDayKey(day);
    if (key) {
      keys.push(key);
    }
  }
  return keys;
}

/** Monday of the Monday-to-Sunday week containing `key`. */
export function weekStartKey(key: DayKey): DayKey | null {
  const date = new Date(`${key}T00:00:00Z`);
  if (Number.isNaN(date.getTime())) {
    return null;
  }
  date.setUTCDate(date.getUTCDate() - ((date.getUTCDay() + 6) % 7));
  return toDayKey(date);
}

const WEEKDAY_LABELS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"] as const;

/** Short weekday label for a day key, e.g. "Mon". */
export function weekdayLabel(key: DayKey): string | null {
  const date = new Date(`${key}T00:00:00Z`);
  if (Number.isNaN(date.getTime())) {
    return null;
  }
  return WEEKDAY_LABELS[date.getUTCDay()] ?? null;
}
