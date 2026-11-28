export type CheckInView =
  | {
      id: string;
      kind: "MISSED_STREAK";
      missedDates: string[];
      sessionsToEase: number;
    }
  | {
      id: string;
      kind: "STUCK_SLOT";
      missedDates: string[];
      day: string;
      time: string;
      moveOptions: number[];
      canRemove: boolean;
    };
