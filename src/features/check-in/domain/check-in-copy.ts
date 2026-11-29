import type { CheckInView } from "@/features/check-in/model/check-in.types";

const HEADLINES: Record<string, string> = {
  MOTIVATIONAL: "Busy few days? No stress — let's ease back in together.",
  STRICT: "Three sessions missed. Back at it this week — I'll lighten the load.",
  SCIENTIFIC:
    "Three missed sessions reduce training tolerance. A lighter week gets you back on track safely.",
};

const STUCK_SLOT_HEADLINES: Record<string, (day: string) => string> = {
  MOTIVATIONAL: (day) => `${day}s don't seem to work for you. Want to move that session?`,
  STRICT: (day) => `You've missed ${day} three weeks running. Let's fix the schedule.`,
  SCIENTIFIC: (day) =>
    `Three missed ${day} sessions in a row point to a schedule conflict. Moving the slot keeps your training consistent.`,
};

export function checkInCopy(
  kind: CheckInView["kind"],
  coachStyle: string,
  day = "",
): { headline: string } {
  const style = coachStyle.toUpperCase();
  if (kind === "STUCK_SLOT") {
    return { headline: (STUCK_SLOT_HEADLINES[style] ?? STUCK_SLOT_HEADLINES.MOTIVATIONAL)(day) };
  }
  return { headline: HEADLINES[style] ?? HEADLINES.MOTIVATIONAL };
}

const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
export const WEEKDAY_NAMES = [
  "Sunday",
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
];
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

export function shortWeekday(weekday: number): string {
  return WEEKDAYS[weekday];
}

// Formats calendar parts as "Fri 20 Nov" without any timezone shift.
export function formatMissedDate(year: number, month: number, day: number): string {
  const weekday = WEEKDAYS[new Date(Date.UTC(year, month - 1, day)).getUTCDay()];
  return `${weekday} ${day} ${MONTHS[month - 1]}`;
}
