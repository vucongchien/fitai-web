import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { getHomePageData } from "@/features/home/server/get-home-page-data";
import {
  CheckInKind,
  RoadmapPhase,
  SessionPlanSource,
  SessionPlanStatus,
} from "@/shared/api/gen/contracts/core/coaching/v1/message/coaching_messages_pb";

const mockGetActiveRoadmap = vi.fn();
const mockGetWorkoutHistory = vi.fn();
const mockGetTodayMenu = vi.fn();
const mockGetNutritionHistory = vi.fn();
const mockGetActiveCheckIn = vi.fn();

vi.mock("@connectrpc/connect", () => ({
  createClient: () => ({
    getActiveRoadmap: mockGetActiveRoadmap,
    getTodayMenu: mockGetTodayMenu,
    getActiveCheckIn: mockGetActiveCheckIn,
    getRoadmapGeneration: vi.fn().mockResolvedValue({}),
    getNutritionSummary: vi.fn().mockResolvedValue({ consumedCalories: 0, targetCalories: 2000 }),
    getNutritionHistory: mockGetNutritionHistory,
    getStreak: vi.fn().mockResolvedValue({}),
    getWallet: vi.fn().mockResolvedValue({}),
    getMyXp: vi.fn().mockResolvedValue({}),
    getProfile: vi.fn().mockResolvedValue({ profile: {} }),
    getPersonalRecords: vi.fn().mockResolvedValue({ records: [] }),
    getWorkoutHistory: mockGetWorkoutHistory,
    searchExercises: vi.fn().mockResolvedValue({ exercises: [] }),
  }),
}));

vi.mock("@/shared/api/server/transport", () => ({
  createServerTransport: () => ({}),
}));

vi.mock("@/shared/auth/session", () => ({
  getAccessToken: () => Promise.resolve("mock_access_token"),
  getAuthenticatedUserId: () => Promise.resolve("usr_test_123"),
  getAuthenticatedSession: () =>
    Promise.resolve({
      accessToken: "mock_access_token",
      userId: "usr_test_123",
      userName: "Test User",
    }),
}));

describe("Home Page Today Timeline Routing & Filtering", () => {
  beforeEach(() => {
    vi.stubEnv("FITAI_RPC_URL", "http://localhost:8080");
    mockGetActiveRoadmap.mockReset();
    mockGetWorkoutHistory.mockResolvedValue({ sessions: [] });
    mockGetTodayMenu.mockReset();
    mockGetTodayMenu.mockResolvedValue({ meals: null });
    mockGetNutritionHistory.mockResolvedValue({ meals: [] });
    mockGetActiveCheckIn.mockReset();
    mockGetActiveCheckIn.mockResolvedValue({});
  });

  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("routes today workout directly to roadmap detail /roadmap/[sessionPlanId]", async () => {
    const today = new Date();
    mockGetActiveRoadmap.mockResolvedValue({
      roadmap: {
        weekPlans: [
          {
            weekNumber: 1,
            phase: RoadmapPhase.ACCUMULATION,
            targetRpe: 7,
            dayPlans: [
              {
                scheduledDate: {
                  year: today.getUTCFullYear(),
                  month: today.getUTCMonth() + 1,
                  day: today.getUTCDate(),
                },
                sessionPlans: [
                  {
                    sessionPlanId: "sp-chest-day-999",
                    targetMuscleGroups: ["Chest", "Triceps"],
                    status: SessionPlanStatus.PENDING,
                    slotTime: "17:30",
                    reasoning: "Chest strength focus",
                  },
                ],
              },
            ],
          },
        ],
      },
    });

    const data = await getHomePageData();
    const workoutItem = data.todayTimeline.find((item) => item.category === "workout");

    expect(workoutItem).toBeDefined();
    expect(workoutItem?.href).toBe("/roadmap/sp-chest-day-999");
    expect(workoutItem?.title).toBe("Chest, Triceps");
  });

  it("marks an ad-hoc session and keeps its internal note off Home", async () => {
    const today = new Date();
    const session = { status: SessionPlanStatus.PENDING, targetMuscleGroups: ["ABDOMINALS"] };
    mockGetActiveRoadmap.mockResolvedValue({
      roadmap: {
        weekPlans: [
          {
            weekNumber: 1,
            dayPlans: [
              {
                scheduledDate: {
                  year: today.getUTCFullYear(),
                  month: today.getUTCMonth() + 1,
                  day: today.getUTCDate(),
                },
                sessionPlans: [
                  {
                    ...session,
                    sessionPlanId: "sp-adhoc",
                    source: SessionPlanSource.USER_ADHOC,
                    reasoning: "ad-hoc session created by user",
                  },
                  {
                    ...session,
                    sessionPlanId: "sp-coach",
                    source: SessionPlanSource.COACH_SCHEDULED,
                    reasoning: "Core strength focus",
                  },
                ],
              },
            ],
          },
        ],
      },
    });

    const data = await getHomePageData();
    const workouts = data.todayTimeline.filter((item) => item.category === "workout");
    expect(workouts).toMatchObject([
      { id: "sp-adhoc", isAdHoc: true, subtitle: "" },
      { id: "sp-coach", isAdHoc: false, subtitle: "Core strength focus" },
    ]);
    expect(data.coachNote).toBe("Core strength focus");
  });

  it("does not insert any future workout item into Home when today has no scheduled workout", async () => {
    mockGetActiveRoadmap.mockResolvedValue({
      roadmap: {
        weekPlans: [
          {
            weekNumber: 1,
            phase: RoadmapPhase.ACCUMULATION,
            dayPlans: [
              {
                scheduledDate: { year: 2099, month: 12, day: 31 },
                sessionPlans: [
                  {
                    sessionPlanId: "sp-future-leg-day",
                    targetMuscleGroups: ["Legs"],
                    status: SessionPlanStatus.PENDING,
                  },
                ],
              },
            ],
          },
        ],
      },
    });

    const data = await getHomePageData();
    const workoutItem = data.todayTimeline.find((item) => item.category === "workout");

    expect(workoutItem).toBeUndefined();
  });

  it("correctly parses backend array-formatted todayMenu into todayTimeline meals", async () => {
    mockGetActiveRoadmap.mockResolvedValue({ roadmap: null });
    mockGetTodayMenu.mockResolvedValue({
      meals: [
        {
          mealType: "Breakfast",
          options: [
            { mealName: "550a1b2c-1111-2222-3333-444455556666-Pho Bo Dac Biet", calories: 450 },
          ],
        },
        {
          mealType: "Lunch",
          options: [{ mealName: "Com Tam Suon Nuong", calories: 650 }],
        },
      ],
    });

    const data = await getHomePageData();
    const mealItems = data.todayTimeline.filter((item) => item.category === "meal");

    expect(mealItems).toHaveLength(2);
    expect(mealItems.map((item) => item.time)).toEqual(["", ""]);
    expect(mealItems[0]?.title).toBe("Breakfast");
    expect(mealItems[0]?.subtitle).toBe("Pho Bo Dac Biet");
    expect(mealItems[0]?.href).toBe("/nutrition/breakfast");
    expect(mealItems[1]?.title).toBe("Lunch");
    expect(mealItems[1]?.subtitle).toBe("Com Tam Suon Nuong");
    expect(mealItems[1]?.href).toBe("/nutrition/lunch");
  });

  it.each([
    [undefined, null],
    [0, 0],
    [88.6, 89],
  ])("preserves a last workout form score of %s", async (averageFormScore, expected) => {
    mockGetActiveRoadmap.mockResolvedValue({ roadmap: null });
    mockGetWorkoutHistory.mockResolvedValue({
      sessions: [{ averageFormScore, totalSets: 2, totalVolume: 0 }],
    });
    expect((await getHomePageData()).lastWorkout?.formScore).toBe(expected);
  });

  it("shows the log time for a recorded meal", async () => {
    mockGetActiveRoadmap.mockResolvedValue({ roadmap: null });
    const loggedAt = new Date().toISOString();
    mockGetNutritionHistory.mockResolvedValueOnce({
      meals: [{ mealType: "Breakfast", mealName: "Pho", loggedAt }],
    });

    const data = await getHomePageData();
    expect(data.todayTimeline.find((item) => item.id === "logged-breakfast")).toMatchObject({
      time: loggedAt.slice(11, 16),
      status: "complete",
    });
  });

  it("maps the active check-in with formatted missed dates", async () => {
    mockGetActiveRoadmap.mockResolvedValue({ roadmap: undefined });
    mockGetActiveCheckIn.mockResolvedValue({
      checkIn: {
        checkInId: "ci-1",
        kind: CheckInKind.MISSED_STREAK,
        missedDates: [{ year: 2026, month: 11, day: 20 }],
        sessionsToEase: 2,
      },
    });
    const data = await getHomePageData();
    expect(data.checkIn).toEqual({
      id: "ci-1",
      kind: "MISSED_STREAK",
      missedDates: ["Fri 20 Nov"],
      sessionsToEase: 2,
    });
  });

  it("treats a failed check-in call as no check-in", async () => {
    mockGetActiveRoadmap.mockResolvedValue({ roadmap: undefined });
    mockGetActiveCheckIn.mockRejectedValue(new Error("unavailable"));
    const data = await getHomePageData();
    expect(data.checkIn).toBeUndefined();
    expect(data.todayTimeline).toBeDefined();
  });
});
