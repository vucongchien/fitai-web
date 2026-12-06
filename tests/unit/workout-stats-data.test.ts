import { Code, ConnectError } from "@connectrpc/connect";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type { TrainingInsights } from "@/shared/training/training-insights";

const mocks = vi.hoisted(() => ({
  getActiveRoadmap: vi.fn(),
  getAuthenticatedSession: vi.fn(),
  getProfile: vi.fn(),
  readTrainingInsights: vi.fn(),
}));

vi.mock("server-only", () => ({}));
vi.mock("@connectrpc/connect", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@connectrpc/connect")>();
  return {
    ...actual,
    createClient: (service: { typeName?: string }) => {
      if (service.typeName?.includes("ProfileService")) {
        return { getProfile: mocks.getProfile };
      }
      return { getActiveRoadmap: mocks.getActiveRoadmap };
    },
  };
});
vi.mock("@/shared/api/server/transport", () => ({
  createServerTransport: () => ({}),
}));
vi.mock("@/shared/auth/session", () => ({
  getAuthenticatedSession: mocks.getAuthenticatedSession,
}));
vi.mock("@/shared/training/read-training-insights", () => ({
  readTrainingInsights: mocks.readTrainingInsights,
}));

import { getWorkoutStatsData } from "@/features/workout-stats/server/get-workout-stats-data";

const LOGGED_TRAINING: TrainingInsights = {
  status: "ready",
  weeks: [
    {
      weekStart: "2026-12-07",
      label: "12-07",
      sessions: 2,
      sets: 18,
      minutes: 95,
      muscles: [{ muscle: "CHEST", label: "Chest", sets: 10 }],
    },
  ],
  strength: [],
  lifetimeSessions: 2,
  lifetimeVolumeKg: 4200,
  exerciseDetailsUnavailable: false,
  setRange: { min: 10, max: 20 },
};

const EMPTY_TRAINING: TrainingInsights = {
  status: "ready",
  weeks: [
    {
      weekStart: "2026-12-07",
      label: "12-07",
      sessions: 0,
      sets: 0,
      minutes: 0,
      muscles: [],
    },
  ],
  strength: [],
  lifetimeSessions: 0,
  lifetimeVolumeKg: 0,
  exerciseDetailsUnavailable: false,
  setRange: { min: 10, max: 20 },
};

const originalRpcUrl = process.env.FITAI_RPC_URL;

beforeEach(() => {
  process.env.FITAI_RPC_URL = "http://127.0.0.1:8080";
  mocks.getAuthenticatedSession.mockResolvedValue({ accessToken: "token", userId: "user-1" });
  mocks.getProfile.mockResolvedValue({ timezone: "UTC", experienceLevel: "intermediate" });
});

afterEach(() => {
  vi.clearAllMocks();
  if (originalRpcUrl === undefined) {
    delete process.env.FITAI_RPC_URL;
  } else {
    process.env.FITAI_RPC_URL = originalRpcUrl;
  }
});

describe("getWorkoutStatsData", () => {
  it("keeps logged training stats when no active roadmap exists", async () => {
    mocks.getActiveRoadmap.mockResolvedValue({ roadmap: undefined });
    mocks.readTrainingInsights.mockResolvedValue(LOGGED_TRAINING);

    const result = await getWorkoutStatsData();

    expect(result.error).toBeUndefined();
    expect(result.adherence).toEqual({ completed: 0, percentage: 0, scheduled: 0 });
    expect(result.training).toEqual(LOGGED_TRAINING);
  });

  it("keeps logged training stats when getActiveRoadmap returns NotFound", async () => {
    mocks.getActiveRoadmap.mockRejectedValue(new ConnectError("no active roadmap", Code.NotFound));
    mocks.readTrainingInsights.mockResolvedValue(LOGGED_TRAINING);

    const result = await getWorkoutStatsData();

    expect(result.error).toBeUndefined();
    expect(result.adherence).toEqual({ completed: 0, percentage: 0, scheduled: 0 });
    expect(result.training).toEqual(LOGGED_TRAINING);
  });

  it("returns NO_ROADMAP when neither an active roadmap nor logged training exists", async () => {
    mocks.getActiveRoadmap.mockResolvedValue({ roadmap: undefined });
    mocks.readTrainingInsights.mockResolvedValue(EMPTY_TRAINING);

    const result = await getWorkoutStatsData();

    expect(result.error?.type).toBe("NO_ROADMAP");
  });

  it("still surfaces CONNECTION_ERROR when getActiveRoadmap fails with a transport error", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => undefined);
    mocks.getActiveRoadmap.mockRejectedValue(new ConnectError("backend down", Code.Unavailable));
    mocks.readTrainingInsights.mockResolvedValue(LOGGED_TRAINING);

    const result = await getWorkoutStatsData();

    expect(result.error?.type).toBe("CONNECTION_ERROR");
    warn.mockRestore();
  });
});
