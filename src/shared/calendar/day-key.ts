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

/** Zone for a user whose profile has none, matching the backend profile default. */
export const DEFAULT_TIME_ZONE = "UTC";

// These parts are read back as numbers, never shown, so the locale only pins digit shapes.
const PARTS_LOCALE = "en-US";
const partsFormatters = new Map<string, Intl.DateTimeFormat>();

function partsFormatter(timeZone: string): Intl.DateTimeFormat {
  let formatter = partsFormatters.get(timeZone);
  if (!formatter) {
    formatter = new Intl.DateTimeFormat(PARTS_LOCALE, {
      day: "2-digit",
      hour: "2-digit",
      hourCycle: "h23",
      minute: "2-digit",
      month: "2-digit",
      numberingSystem: "latn",
      timeZone,
      year: "numeric",
    });
    partsFormatters.set(timeZone, formatter);
  }
  return formatter;
}

/** The profile's IANA zone when the runtime knows it, else `DEFAULT_TIME_ZONE`. */
export function resolveTimeZone(name: string | null | undefined): string {
  const trimmed = name?.trim();
  if (!trimmed) {
    return DEFAULT_TIME_ZONE;
  }
  try {
    partsFormatter(trimmed);
    return trimmed;
  } catch {
    return DEFAULT_TIME_ZONE;
  }
}

function wallClock(date: Date, timeZone: string): { day: DayKey; minutes: number } {
  const parts: Record<string, string> = {};
  for (const part of partsFormatter(resolveTimeZone(timeZone)).formatToParts(date)) {
    parts[part.type] = part.value;
  }
  return {
    day: `${parts.year}-${parts.month}-${parts.day}`,
    minutes: Number(parts.hour) * 60 + Number(parts.minute),
  };
}

/** Formats a `Date` as the day key of its calendar day in `timeZone`. */
export function toZonedDayKey(date: Date, timeZone: string): DayKey | null {
  if (Number.isNaN(date.getTime())) {
    return null;
  }
  return wallClock(date, timeZone).day;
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
// which must be read in the user's zone; anything else is already wall-clock text.
function parseInstant(loggedAt: string): Date | null {
  if (
    !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2}(\.\d+)?)?(Z|[+-]\d{2}:?\d{2})$/i.test(loggedAt.trim())
  ) {
    return null;
  }
  const parsed = new Date(loggedAt);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
}

/** Calendar day of a logged-at instant in `timeZone`; wall-clock strings keep their leading date. */
export function dayKeyFromLoggedAt(loggedAt: string | undefined, timeZone: string): DayKey | null {
  if (!loggedAt) {
    return null;
  }

  const instant = parseInstant(loggedAt);
  if (instant) {
    return wallClock(instant, timeZone).day;
  }

  const leading = /^(\d{4}-\d{2}-\d{2})/.exec(loggedAt.trim());
  return leading?.[1] ?? null;
}

/** Minutes since midnight in `timeZone`, for ordering a day's meals. Unparseable values sort last. */
export function minutesOfDay(loggedAt: string | undefined, timeZone: string): number {
  if (!loggedAt) {
    return Number.MAX_SAFE_INTEGER;
  }

  const instant = parseInstant(loggedAt);
  if (instant) {
    return wallClock(instant, timeZone).minutes;
  }

  const clock = /(\d{1,2}):(\d{2})/.exec(loggedAt);
  if (!clock) {
    return Number.MAX_SAFE_INTEGER;
  }
  return Number(clock[1]) * 60 + Number(clock[2]);
}

/** Formats a logged-at value as a clock label in `timeZone`, e.g. "07:30". */
export function clockLabel(loggedAt: string | undefined, timeZone: string): string | null {
  const minutes = minutesOfDay(loggedAt, timeZone);
  if (minutes === Number.MAX_SAFE_INTEGER) {
    return null;
  }
  return `${pad(Math.floor(minutes / 60))}:${pad(minutes % 60)}`;
}

/**
 * Dates to ask `GetNutritionHistory` for so its UTC day bounds cover the last
 * `days` calendar days in any zone (UTC-12 to UTC+14); callers then keep only
 * the days they need by `dayKeyFromLoggedAt`.
 */
export function mealHistoryRequestRange(
  now: Date,
  days: number,
): { startDate: DayKey; endDate: DayKey } {
  const utcToday = toDayKey(now) ?? "1970-01-01";
  const end = new Date(`${utcToday}T00:00:00Z`);
  end.setUTCDate(end.getUTCDate() + 2);
  return {
    startDate: dayKeyRange(utcToday, days + 2)[0] ?? utcToday,
    endDate: toDayKey(end) ?? utcToday,
  };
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
