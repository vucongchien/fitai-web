export type CheckInView = {
  id: string;
  kind: "MISSED_STREAK";
  missedDates: string[];
  sessionsToEase: number;
};
