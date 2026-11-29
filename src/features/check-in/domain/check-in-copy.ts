import type { CheckInView } from "@/features/check-in/model/check-in.types";

const HEADLINES: Record<string, string> = {
  MOTIVATIONAL: "Busy few days? No stress — let's ease back in together.",
  STRICT: "Three sessions missed. Back at it this week — I'll lighten the load.",
  SCIENTIFIC:
    "Three missed sessions reduce training tolerance. A lighter week gets you back on track safely.",
};

export function checkInCopy(_kind: CheckInView["kind"], coachStyle: string): { headline: string } {
  const headline = HEADLINES[coachStyle.toUpperCase()] ?? HEADLINES.MOTIVATIONAL;
  return { headline };
}

const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

// Formats calendar parts as "Fri 20 Nov" without any timezone shift.
export function formatMissedDate(year: number, month: number, day: number): string {
  const weekday = WEEKDAYS[new Date(Date.UTC(year, month - 1, day)).getUTCDay()];
  return `${weekday} ${day} ${MONTHS[month - 1]}`;
}
