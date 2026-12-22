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
  adaptSessionPlanPageData,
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
    expect(formatDate(undefined)).toEqual({ dayStr: "", dateStr: "" });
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
    expect(data.currentWeekSessions[0]).toMatchObject({ duration: null, targetRpe: 7 });
    expect(data.allWeeks?.[0]?.sessions[0].duration).toBeNull();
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

describe("ad-hoc sessions in the roadmap", () => {
  const today = new Date();
  const todayDate = {
    day: today.getDate(),
    month: today.getMonth() + 1,
    year: today.getFullYear(),
  };
  const adHoc = {
    reasoning: "ad-hoc session created by user",
    sessionPlanId: "sp-adhoc",
    source: SessionPlanSource.USER_ADHOC,
    status: SessionPlanStatus.PENDING,
    targetMuscleGroups: ["ABDOMINALS"],
  };
  const coach = {
    reasoning: "Leg strength focus",
    sessionPlanId: "sp-coach",
    source: SessionPlanSource.COACH_SCHEDULED,
    status: SessionPlanStatus.PENDING,
    targetMuscleGroups: ["QUADRICEPS"],
  };
  const roadmapOf = (...weeks: object[][]) =>
    ({
      weekPlans: weeks.map((sessionPlans, index) => ({
        dayPlans: [{ scheduledDate: todayDate, sessionPlans }],
        weekNumber: index + 1,
      })),
    }) as unknown as Roadmap;

  it("marks them, hides the internal note and never makes them the next session", () => {
    const data = adaptRoadmapPageData(roadmapOf([adHoc, coach]));
    for (const sessions of [data.currentWeekSessions, data.allWeeks?.[0]?.sessions]) {
      expect(sessions).toMatchObject([
        { id: "sp-adhoc", isAdHoc: true, reasoning: undefined, status: "planned" },
        { id: "sp-coach", isAdHoc: false, reasoning: "Leg strength focus", status: "next" },
      ]);
    }
  });

  it("completes a week whose only open session is an abandoned ad-hoc one", () => {
    const done = { ...coach, status: SessionPlanStatus.COMPLETED };
    expect(adaptRoadmapPageData(roadmapOf([done, adHoc], [coach])).activeWeek).toBe(2);
    expect(adaptRoadmapPageData(roadmapOf([done, coach], [coach])).activeWeek).toBe(1);
  });

  it("marks the session page and drops the internal note", () => {
    const page = (session: object) =>
      adaptSessionPlanPageData(session as never, { injuries: [] } as never);
    expect(page(adHoc)).toMatchObject({ isAdHoc: true, sessionDescription: "" });
    expect(page(coach)).toMatchObject({
      isAdHoc: false,
      sessionDescription: "Leg strength focus",
    });
  });
});

describe("adaptWorkoutStatsData roadmap week", () => {
  const coach = (id: string, day: number, status: number) => ({
    sessionPlanId: id,
    scheduledDate: { day, month: 12, year: 2026 },
    status,
    source: SessionPlanSource.COACH_SCHEDULED,
    kind: SessionKind.TRAINING,
  });
  // Week 1 starts on a Saturday, the day the plan was generated.
  const weeks = [
    {
      startDate: { day: 19, month: 12, year: 2026 },
      dayPlans: [
        { sessionPlans: [coach("sun", 20, 2)] },
        { sessionPlans: [coach("mon", 21, 1)] },
        { sessionPlans: [coach("fri", 25, 1)] },
      ],
    },
    {
      startDate: { day: 26, month: 12, year: 2026 },
      dayPlans: [{ sessionPlans: [coach("next", 27, 1)] }],
    },
  ];

  it("counts the roadmap week holding today, not the Monday-to-Sunday week", () => {
    const stats = adaptWorkoutStatsData(weeks, "2026-12-19", { status: "unavailable" });
    expect(stats.dateLabel).toBe("19 – 25 December");
    expect(stats.adherence).toStrictEqual({ completed: 1, percentage: 33, scheduled: 3 });
  });

  it("uses the first week before the plan starts and the last week after it ends", () => {
    expect(adaptWorkoutStatsData(weeks, "2026-12-10", { status: "unavailable" }).dateLabel).toBe(
      "19 – 25 December",
    );
    expect(adaptWorkoutStatsData(weeks, "2027-01-15", { status: "unavailable" }).dateLabel).toBe(
      "26 December – 1 January",
    );
  });

  it("leaves ad-hoc and recovery sessions out of the goal", () => {
    const withExtras = [
      {
        ...weeks[0],
        dayPlans: [
          ...weeks[0].dayPlans,
          { sessionPlans: [{ ...coach("adhoc", 22, 2), source: SessionPlanSource.USER_ADHOC }] },
          { sessionPlans: [{ ...coach("rest", 23, 1), kind: SessionKind.RECOVERY }] },
        ],
      },
    ];
    const stats = adaptWorkoutStatsData(withExtras, "2026-12-19", { status: "unavailable" });
    expect(stats.adherence.scheduled).toBe(3);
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

describe("next session in the roadmap", () => {
  const coachOn = (day: number, id: string) => ({
    scheduledDate: { day, month: 12, year: 2026 },
    sessionPlans: [
      {
        sessionPlanId: id,
        source: SessionPlanSource.COACH_SCHEDULED,
        status: SessionPlanStatus.PENDING,
        targetMuscleGroups: ["CHEST"],
      },
    ],
  });
  const roadmap = {
    weekPlans: [
      { weekNumber: 1, dayPlans: [coachOn(20, "sun"), coachOn(21, "mon"), coachOn(23, "wed")] },
      { weekNumber: 2, dayPlans: [coachOn(27, "next-sun")] },
    ],
  } as unknown as Roadmap;
  const statuses = (sessions: { id: string; status: string }[] = []) =>
    Object.fromEntries(sessions.map((s) => [s.id, s.status]));

  it("skips sessions whose day has passed, in both week views", () => {
    const data = adaptRoadmapPageData(roadmap, "en-US", "2026-12-22");
    const expected = { sun: "planned", mon: "planned", wed: "next" };
    expect(statuses(data.currentWeekSessions)).toStrictEqual(expected);
    expect(statuses(data.allWeeks?.[0]?.sessions)).toStrictEqual(expected);
    expect(statuses(data.allWeeks?.[1]?.sessions)).toStrictEqual({ "next-sun": "planned" });
  });

  it("keeps today's open session as next", () => {
    const data = adaptRoadmapPageData(roadmap, "en-US", "2026-12-21");
    expect(statuses(data.allWeeks?.[0]?.sessions)).toMatchObject({ mon: "next", wed: "planned" });
  });

  it("moves next into the following week once this week's sessions are past", () => {
    const data = adaptRoadmapPageData(roadmap, "en-US", "2026-12-24");
    expect(statuses(data.allWeeks?.[0]?.sessions)).toStrictEqual({
      sun: "planned",
      mon: "planned",
      wed: "planned",
    });
    expect(statuses(data.allWeeks?.[1]?.sessions)).toStrictEqual({ "next-sun": "next" });
  });
});
