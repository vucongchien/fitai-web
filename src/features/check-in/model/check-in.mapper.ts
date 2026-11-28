import { formatMissedDate, WEEKDAY_NAMES } from "@/features/check-in/domain/check-in-copy";
import type { CheckInView } from "@/features/check-in/model/check-in.types";
import type { CheckIn } from "@/shared/api/gen/contracts/core/coaching/v1/message/coaching_messages_pb";
import { CheckInKind } from "@/shared/api/gen/contracts/core/coaching/v1/message/coaching_messages_pb";

const SLOT_PATTERN = /^([a-z]{3}):(\d{2}:\d{2})(?:-(\d{2}:\d{2}))?$/;
const SLOT_DAYS = ["sun", "mon", "tue", "wed", "thu", "fri", "sat"];

// Parses a canonical slot like "wed:17:30-19:00" or "wed:17:30" for display.
function parseSlot(slot: string): { day: string; time: string } | undefined {
  const match = SLOT_PATTERN.exec(slot);
  const weekday = match ? SLOT_DAYS.indexOf(match[1]) : -1;
  if (!match || weekday < 0) {
    return undefined;
  }
  const time = match[3] ? `${match[2]}–${match[3]}` : match[2];
  return { day: WEEKDAY_NAMES[weekday], time };
}

// An unknown kind or unparsable slot yields no check-in, so Home never shows a card it cannot word.
export function toCheckInView(checkIn: CheckIn | undefined): CheckInView | undefined {
  if (!checkIn) {
    return undefined;
  }
  const missedDates = checkIn.missedDates.map((d) => formatMissedDate(d.year, d.month, d.day));
  if (checkIn.kind === CheckInKind.MISSED_STREAK) {
    return {
      id: checkIn.checkInId,
      kind: "MISSED_STREAK",
      missedDates,
      sessionsToEase: checkIn.sessionsToEase,
    };
  }
  if (checkIn.kind === CheckInKind.STUCK_SLOT) {
    const slot = parseSlot(checkIn.slot);
    if (!slot) {
      return undefined;
    }
    return {
      id: checkIn.checkInId,
      kind: "STUCK_SLOT",
      missedDates,
      ...slot,
      moveOptions: checkIn.moveOptions,
      canRemove: checkIn.canRemove,
    };
  }
  return undefined;
}
