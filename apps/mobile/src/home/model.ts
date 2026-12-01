import type { Roadmap } from "@fitai/contracts/contracts/core/coaching/v1/message/coaching_messages_pb";

export function scheduledToday(roadmap: Roadmap | undefined, timezone: string, now: Date) {
  const day = dateParts(timezone, now);
  const value = (part: string) => Number(day.find((item) => item.type === part)?.value);
  return (
    roadmap?.weekPlans
      .flatMap((week) =>
        week.dayPlans.flatMap((plan) =>
          plan.sessionPlans.filter((session) => {
            const date = session.scheduledDate ?? plan.scheduledDate;
            return (
              date?.year === value("year") &&
              date.month === value("month") &&
              date.day === value("day")
            );
          }),
        ),
      )
      .toSorted((left, right) => left.slotTime.localeCompare(right.slotTime)) ?? []
  );
}

function dateParts(timezone: string, now: Date) {
  try {
    return new Intl.DateTimeFormat("en-CA", {
      timeZone: timezone || "UTC",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    }).formatToParts(now);
  } catch {
    return new Intl.DateTimeFormat("en-CA", {
      timeZone: "UTC",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    }).formatToParts(now);
  }
}
