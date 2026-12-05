import { describe, expect, it } from "vitest";

import { adaptWorkoutStatsData } from "@/features/workout-stats/model/workout-stats.mapper";
import type {
  Roadmap,
  WeekPlan,
} from "@/shared/api/gen/contracts/core/coaching/v1/message/coaching_messages_pb";
import {
  SessionKind,
  SessionPlanSource,
  SessionPlanStatus,
} from "@/shared/api/gen/contracts/core/coaching/v1/message/coaching_messages_pb";
import {
  adaptRoadmapPageData,
  countPlanned,
  formatDate,
  formatPrescriptionLine,
  formatWeekDateRange,
  mapSessionStatus,
  recoveryLine,
} from "@/shared/roadmap/roadmap-page.mapper";

describe("formatWeekDateRange", () => {
  it("calculates a standard 7-day range (Mon to Sun) from start date", () => {
    const startDate = { day: 10, month: 8, year: 2026 }; // Mon, Aug 10, 2026
    const range = formatWeekDateRange(startDate);
    expect(range).toBe("Aug 10–Aug 16");
  });

  it("returns empty string when start date is missing", () => {
    expect(formatWeekDateRange(undefined)).toBe("");
  });
});

describe("adaptRoadmapPageData", () => {
  it("formats currentWeekDateRange as 7 days from week start date", () => {
    const roadmapMock: Partial<Roadmap> = {
      weekPlans: [
        {
          weekNumber: 1,
          phase: 1,
          targetRpe: 7,
          startDate: { day: 10, month: 8, year: 2026 } as any,
          endDate: { day: 17, month: 8, year: 2026 } as any, // Raw backend end date (Aug 17)
          dayPlans: [
            {
              scheduledDate: { day: 10, month: 8, year: 2026 } as any,
              sessionPlans: [
                {
                  sessionPlanId: "sp-1",
                  status: 1, // PENDING
                  targetMuscleGroups: ["CHEST", "MIDDLE_BACK"],
                  slotTime: "17:30-19:00",
                } as any,
              ],
            },
          ],
        } as any,
      ],
    };

    const data = adaptRoadmapPageData(roadmapMock as Roadmap);
    expect(data.currentWeekDateRange).toBe("Aug 10–Aug 16");
    expect(data.activeWeek).toBe(1);
    expect(data.currentWeekSessions).toHaveLength(1);
    expect(data.currentWeekSessions[0]?.title).toBe("Chest, Middle Back");
  });

  it("sets future pending sessions to planned status (grey) and only sets today pending sessions to next (green)", () => {
    const today = new Date();
    const todayScheduledDate = {
      day: today.getDate(),
      month: today.getMonth() + 1,
      year: today.getFullYear(),
    };

    const roadmapMock: Partial<Roadmap> = {
      weekPlans: [
        {
          weekNumber: 1,
          phase: 1,
          targetRpe: 7,
          dayPlans: [
            {
              scheduledDate: { day: 10, month: 8, year: 2050 } as any, // Future date (year 2050)
              sessionPlans: [
                {
                  sessionPlanId: "sp-future",
                  status: 1, // PENDING
                  targetMuscleGroups: ["CHEST", "BACK"],
                  slotTime: "17:30-19:00",
                } as any,
              ],
            },
            {
              scheduledDate: todayScheduledDate as any, // Today's date
              sessionPlans: [
                {
                  sessionPlanId: "sp-today",
                  status: 1, // PENDING
                  targetMuscleGroups: ["LEGS"],
                  slotTime: "18:00-19:30",
                } as any,
              ],
            },
          ],
        } as any,
      ],
    };

    const data = adaptRoadmapPageData(roadmapMock as Roadmap);
    const futureSession = data.currentWeekSessions.find((s) => s.id === "sp-future");
    const todaySession = data.currentWeekSessions.find((s) => s.id === "sp-today");

    expect(futureSession?.status).toBe("planned");
    expect(todaySession?.status).toBe("next");
  });

  it("marks active-recovery sessions so the week route can label them", () => {
    const roadmapMock: Partial<Roadmap> = {
      weekPlans: [
        {
          weekNumber: 1,
          phase: 1,
          targetRpe: 7,
          dayPlans: [
            {
              scheduledDate: { day: 10, month: 8, year: 2050 } as any,
              sessionPlans: [
                {
                  sessionPlanId: "sp-train",
                  status: 1,
                  targetMuscleGroups: ["CHEST"],
                  kind: SessionKind.TRAINING,
                } as any,
                {
                  sessionPlanId: "sp-recover",
                  status: 1,
                  targetMuscleGroups: ["HAMSTRINGS"],
                  kind: SessionKind.RECOVERY,
                } as any,
              ],
            },
          ],
        } as any,
      ],
    };

    const data = adaptRoadmapPageData(roadmapMock as Roadmap);
    expect(data.currentWeekSessions.find((s) => s.id === "sp-train")?.isRecovery).toBe(false);
    expect(data.currentWeekSessions.find((s) => s.id === "sp-recover")?.isRecovery).toBe(true);
  });
});

describe("adaptWorkoutStatsData window sync", () => {
  it("uses upcoming week plan dates when current week has no plans", () => {
    const plans = [
      {
        sessionPlanId: "sp-1",
        scheduledDate: { day: 10, month: 8, year: 2026 }, // Aug 10
        status: 1, // PENDING
      },
      {
        sessionPlanId: "sp-2",
        scheduledDate: { day: 11, month: 8, year: 2026 }, // Aug 11
        status: 1,
      },
    ];

    const stats = adaptWorkoutStatsData(plans, "2026-08-08", { status: "unavailable" });
    expect(stats.dateLabel).toBe("10 – 16 August");
    expect(stats.adherence.scheduled).toBe(2);
    expect(stats.adherence.completed).toBe(0);
  });

  it("counts the Monday-to-Sunday week rather than the trailing seven days", () => {
    const plans = [
      { sessionPlanId: "last-sat", scheduledDate: { day: 1, month: 8, year: 2026 }, status: 2 },
      { sessionPlanId: "mon", scheduledDate: { day: 3, month: 8, year: 2026 }, status: 2 },
      { sessionPlanId: "sun", scheduledDate: { day: 9, month: 8, year: 2026 }, status: 1 },
    ];

    const stats = adaptWorkoutStatsData(plans, "2026-08-06", { status: "unavailable" });
    expect(stats.dateLabel).toBe("3 – 9 August");
    expect(stats.adherence).toStrictEqual({ completed: 1, percentage: 50, scheduled: 2 });
  });
});

describe("formatPrescriptionLine", () => {
  it("shows the prescribed load so a progression is visible", () => {
    expect(formatPrescriptionLine({ targetSets: 4, targetReps: 6, targetWeight: 17.5 })).toBe(
      "4 × 6 · 17.5 kg",
    );
  });

  it("leaves bodyweight lines and holds without a load", () => {
    expect(formatPrescriptionLine({ targetSets: 3, targetReps: 12, targetWeight: 0 })).toBe(
      "3 × 12",
    );
    expect(formatPrescriptionLine({ targetSets: 1, targetReps: 0, durationSeconds: 60 })).toBe(
      "1 × 60s",
    );
  });
});

describe("recoveryLine", () => {
  it("only promises recovery sessions the week has", () => {
    expect(recoveryLine(0)).toBe("Rest days between sessions");
    expect(recoveryLine(1)).toBe("Plus 1 guided recovery session");
    expect(recoveryLine(2)).toBe("Plus 2 guided recovery sessions");
  });
});

describe("mapSessionStatus", () => {
  it("shows a session stopped mid-workout as stopped, not skipped", () => {
    expect(mapSessionStatus(SessionPlanStatus.ABORTED, false)).toBe("stopped");
    expect(mapSessionStatus(SessionPlanStatus.SKIPPED, false)).toBe("skipped");
  });
});

describe("countPlanned", () => {
  it("counts the coach's sessions, not the athlete's own extras", () => {
    const week = {
      dayPlans: [
        {
          sessionPlans: [
            { source: SessionPlanSource.COACH_SCHEDULED, kind: SessionKind.TRAINING },
            { source: SessionPlanSource.USER_ADHOC, kind: SessionKind.TRAINING },
            { source: SessionPlanSource.COACH_SCHEDULED, kind: SessionKind.RECOVERY },
          ],
        },
      ],
    } as unknown as WeekPlan;
    expect(countPlanned(week, false)).toBe(1);
    expect(countPlanned(week, true)).toBe(1);
    expect(countPlanned(undefined, false)).toBe(0);
  });
});
