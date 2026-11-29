import { formatMissedDate } from "@/features/check-in/domain/check-in-copy";
import type { CheckInView } from "@/features/check-in/model/check-in.types";
import type { CheckIn } from "@/shared/api/gen/contracts/core/coaching/v1/message/coaching_messages_pb";
import { CheckInKind } from "@/shared/api/gen/contracts/core/coaching/v1/message/coaching_messages_pb";

const KINDS: Partial<Record<CheckInKind, CheckInView["kind"]>> = {
  [CheckInKind.MISSED_STREAK]: "MISSED_STREAK",
};

// An unknown kind yields no check-in, so Home never shows a card it cannot word.
export function toCheckInView(checkIn: CheckIn | undefined): CheckInView | undefined {
  const kind = checkIn ? KINDS[checkIn.kind] : undefined;
  if (!checkIn || !kind) {
    return undefined;
  }
  return {
    id: checkIn.checkInId,
    kind,
    missedDates: checkIn.missedDates.map((d) => formatMissedDate(d.year, d.month, d.day)),
    sessionsToEase: checkIn.sessionsToEase,
  };
}
