import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const {
  mockRedirect,
  mockGetAuthenticatedSession,
  mockCreateServerTransport,
  mockGetProfile,
  mockGetBodyMetricsHistory,
  mockGetInjuryHistory,
  mockGetWorkoutHistory,
  mockGetActiveRoadmap,
  mockGetTrainingProgress,
  mockBatchGetExercises,
} = vi.hoisted(() => ({
  mockRedirect: vi.fn((url: string) => {
    throw new Error(`REDIRECT:${url}`);
  }),
  mockGetAuthenticatedSession: vi.fn(),
  mockCreateServerTransport: vi.fn(() => ({})),
  mockGetProfile: vi.fn(),
  mockGetBodyMetricsHistory: vi.fn(),
  mockGetInjuryHistory: vi.fn(),
  mockGetWorkoutHistory: vi.fn(),
  mockGetActiveRoadmap: vi.fn(),
  mockGetTrainingProgress: vi.fn(),
  mockBatchGetExercises: vi.fn(),
}));

vi.mock("server-only", () => ({}));
vi.mock("next/navigation", () => ({
  redirect: mockRedirect,
}));
vi.mock("@/shared/auth/session", () => ({
  getAuthenticatedSession: mockGetAuthenticatedSession,
}));
vi.mock("@/shared/api/server/transport", () => ({
  createServerTransport: mockCreateServerTransport,
}));
vi.mock("@connectrpc/connect", () => ({
  createClient: (service: { typeName?: string }) => {
    if (service.typeName?.includes("ProfileService")) {
      return {
        getProfile: mockGetProfile,
        getBodyMetricsHistory: mockGetBodyMetricsHistory,
        getInjuryHistory: mockGetInjuryHistory,
      };
    }
    if (service.typeName?.includes("WorkoutExecutionService")) {
      return {
        getWorkoutHistory: mockGetWorkoutHistory,
        getTrainingProgress: mockGetTrainingProgress,
      };
    }
    if (service.typeName?.includes("ExerciseService")) {
      return { batchGetExercises: mockBatchGetExercises };
    }
    return {
      getActiveRoadmap: mockGetActiveRoadmap,
    };
  },
}));

import { getProgressDashboardData } from "@/features/progress/server/get-progress-dashboard-data";
import {
  InjurySeverity,
  JointRegion,
  MuscleGroup,
} from "@/shared/api/gen/contracts/supporting/exercise/v1/message/taxonomy_pb";

describe("getProgressDashboardData", () => {
  const originalRpcUrl = process.env.FITAI_RPC_URL;

  beforeEach(() => {
    vi.clearAllMocks();
    process.env.FITAI_RPC_URL = "http://localhost:50051";
    mockGetAuthenticatedSession.mockResolvedValue({
      accessToken: "token-123",
      userId: "user-9876",
      userName: "Alex",
    });
  });

  afterEach(() => {
    process.env.FITAI_RPC_URL = originalRpcUrl;
  });

  it("redirects to /login when unauthenticated", async () => {
    mockGetAuthenticatedSession.mockResolvedValue({
      accessToken: null,
      userId: null,
      userName: null,
    });

    await expect(getProgressDashboardData()).rejects.toThrow("REDIRECT:/login");
    expect(mockRedirect).toHaveBeenCalledWith("/login");
  });

  it("returns fallback data when FITAI_RPC_URL is not configured", async () => {
    delete process.env.FITAI_RPC_URL;

    const result = await getProgressDashboardData();

    expect(result.athleteName).toBe("Alex");
    expect(result.entries).toEqual([]);
    expect(result.heatmapWeeks).toHaveLength(12);
    expect(result.weeklyGoal).toBeNull();
    expect(result.training).toEqual({ status: "unavailable" });
  });

  it("maps gRPC responses and shows no weekly goal when no roadmap exists", async () => {
    const nowSec = Math.floor(Date.now() / 1000);

    mockGetProfile.mockResolvedValue({
      fullName: "Alex Rivera",
      heightCm: 175,
      weightKg: 74,
      bodyFatPercent: 18,
      targetWeightKg: 70,
      targetBodyFatPercent: 15,
      preferredMuscleGroups: [MuscleGroup.CHEST, MuscleGroup.LATS],
      preferredWorkoutTimes: ["07:00", "18:00", "19:00", "08:00"],
    });
    mockGetBodyMetricsHistory.mockResolvedValue({
      metrics: [
        {
          id: "m1",
          weightKg: 73.5,
          bodyFatPercent: 17.8,
          heightCm: 0,
          progressPhotoUrl: "https://images.unsplash.com/photo-1",
          loggedAt: "2026-11-01T08:00:00Z",
        },
      ],
    });
    mockGetInjuryHistory.mockResolvedValue({
      injuries: [
        {
          region: JointRegion.SHOULDER,
          muscle: MuscleGroup.SHOULDERS,
          severity: InjurySeverity.MILD,
          isRecovered: false,
        },
        { region: JointRegion.KNEE, severity: InjurySeverity.MODERATE, isRecovered: false },
        { region: JointRegion.ELBOW, severity: InjurySeverity.MILD, isRecovered: true },
      ],
    });
    mockGetWorkoutHistory.mockResolvedValue({
      sessions: [
        { sessionId: "s1", date: { seconds: nowSec }, totalSets: 12, totalVolume: 2400 },
        {
          sessionId: "s2",
          date: { seconds: nowSec - 86400 },
          totalSets: 10,
          totalVolume: 1800,
        },
      ],
    });
    mockGetActiveRoadmap.mockRejectedValue(new Error("No active roadmap"));
    mockGetTrainingProgress.mockResolvedValue({
      weeks: [{ weekStart: "2026-11-30", sessions: 2n, sets: 22n, minutes: 90n, muscleSets: [] }],
      strength: [{ exerciseId: "ex-bench", points: [] }],
      lifetimeSessions: 108n,
      lifetimeVolumeKg: 438_000,
      exerciseDetailsUnavailable: false,
    });
    mockBatchGetExercises.mockResolvedValue({
      exercises: [{ id: "ex-bench", name: "Bench Press" }],
    });

    const result = await getProgressDashboardData();

    expect(result.athleteName).toBe("Alex Rivera");
    expect(result.currentWeightKg).toBe(73.5);
    expect(result.heightCm).toBe(175);
    expect(result.photos).toHaveLength(1);
    expect(result.activeInjuries).toEqual([
      { area: "Shoulders", severity: "Mild" },
      { area: "Knee", severity: "Moderate" },
    ]);
    expect(result.preferredMuscleGroups).toEqual(["Chest", "Lats"]);
    expect(result.weeklyGoal).toBeNull();
    expect(mockGetTrainingProgress).toHaveBeenCalledWith({ weeks: 12 });
    expect(result.training).toMatchObject({
      status: "ready",
      lifetimeSessions: 108,
      lifetimeVolumeKg: 438_000,
      strength: [{ exerciseId: "ex-bench", name: "Bench Press" }],
    });
  });

  it("reports training progress as unavailable instead of zeros when the RPC fails", async () => {
    mockGetProfile.mockResolvedValue({ fullName: "Alex Rivera" });
    mockGetBodyMetricsHistory.mockResolvedValue({ metrics: [] });
    mockGetInjuryHistory.mockResolvedValue({ injuries: [] });
    mockGetWorkoutHistory.mockResolvedValue({ sessions: [] });
    mockGetActiveRoadmap.mockRejectedValue(new Error("No active roadmap"));
    mockGetTrainingProgress.mockRejectedValue(new Error("unavailable"));
    const consoleError = vi.spyOn(console, "error").mockImplementation(() => {});

    const result = await getProgressDashboardData();

    expect(result.athleteName).toBe("Alex Rivera");
    expect(result.training).toEqual({ status: "unavailable" });
    expect(mockBatchGetExercises).not.toHaveBeenCalled();
    consoleError.mockRestore();
  });

  it("keeps strength trends when exercise names cannot be loaded", async () => {
    mockGetProfile.mockResolvedValue({ fullName: "Alex Rivera", experienceLevel: "beginner" });
    mockGetBodyMetricsHistory.mockResolvedValue({ metrics: [] });
    mockGetInjuryHistory.mockResolvedValue({ injuries: [] });
    mockGetWorkoutHistory.mockResolvedValue({ sessions: [] });
    mockGetActiveRoadmap.mockRejectedValue(new Error("No active roadmap"));
    mockGetTrainingProgress.mockResolvedValue({
      weeks: [],
      strength: [{ exerciseId: "ex-bench", points: [] }],
      lifetimeSessions: 0n,
      lifetimeVolumeKg: 0,
      exerciseDetailsUnavailable: false,
    });
    mockBatchGetExercises.mockRejectedValue(new Error("catalog down"));
    const consoleError = vi.spyOn(console, "error").mockImplementation(() => {});

    const result = await getProgressDashboardData();

    expect(result.training).toMatchObject({
      status: "ready",
      setRange: { min: 6, max: 12 },
      strength: [{ exerciseId: "ex-bench", name: "Unnamed exercise" }],
    });
    consoleError.mockRestore();
  });
});
