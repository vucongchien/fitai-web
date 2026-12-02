import { create } from "@bufbuild/protobuf";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, render, screen, waitFor } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { CoachStatus } from "../../apps/mobile/src/profile/coach-status";
import {
  GetActiveRoadmapResponseSchema,
  GetRoadmapGenerationResponseSchema,
  RoadmapGenerationStatus,
} from "../../src/shared/api/gen/contracts/core/coaching/v1/message/coaching_messages_pb";
import { GetProfileResponseSchema } from "../../src/shared/api/gen/contracts/supporting/profile/v1/message/profile_messages_pb";
const mocks = vi.hoisted(() => ({
  generation: vi.fn(),
  roadmap: vi.fn(),
  profile: vi.fn(),
  signal: new AbortController().signal,
}));
vi.mock("../../apps/mobile/src/auth/provider", () => ({
  useAuth: () => ({ sessionKey: "athlete:1", accountSignal: mocks.signal }),
  useClients: () => ({
    profile: { getProfile: mocks.profile },
    coaching: { getRoadmapGeneration: mocks.generation, getActiveRoadmap: mocks.roadmap },
  }),
}));
vi.mock("expo-router", () => ({ router: { push: vi.fn() } }));
vi.mock("lucide-react-native", () => ({ Sparkles: () => null }));
vi.mock("react-native", () => ({
  View: ({ children }: { children: ReactNode }) => <div>{children}</div>,
  Text: ({ children }: { children: ReactNode }) => <span>{children}</span>,
  StyleSheet: { create: <T,>(style: T) => style },
}));
vi.mock("../../apps/mobile/src/ui/primitives", () => ({
  Body: ({ children }: { children: ReactNode }) => <p>{children}</p>,
  ErrorMessage: ({ children }: { children: ReactNode }) => <p role="alert">{children}</p>,
  Loading: ({ label }: { label: string }) => <p>{label}</p>,
  Action: ({ title, onPress }: { title: string; onPress(): void }) => (
    <button onClick={onPress}>{title}</button>
  ),
  colors: {},
  styles: {},
}));
beforeEach(() => {
  vi.resetAllMocks();
  mocks.profile.mockResolvedValue(
    create(GetProfileResponseSchema, { onboardingFinishedAt: "2026-12-02", missingFields: [] }),
  );
});
afterEach(cleanup);
function mount() {
  const cache = new QueryClient({
    defaultOptions: { queries: { retry: false, staleTime: Infinity } },
  });
  cache.setQueryData(
    ["athlete:1", "active-roadmap", "detail"],
    create(GetActiveRoadmapResponseSchema, { roadmap: { roadmapId: "old-plan" } }),
  );
  render(
    <QueryClientProvider client={cache}>
      <CoachStatus />
    </QueryClientProvider>,
  );
  return cache;
}
describe("coach plan lifecycle", () => {
  it("shows replacement-job progress and cancel even when an old plan exists", async () => {
    mocks.generation.mockResolvedValue(
      create(GetRoadmapGenerationResponseSchema, {
        generation: { generationId: "replacement", status: RoadmapGenerationStatus.RUNNING },
      }),
    );
    mount();
    expect(await screen.findByText("Your coach is preparing your plan…")).toBeInTheDocument();
    expect(screen.getByText("Cancel plan preparation")).toBeInTheDocument();
  });
  it("refreshes the same active-plan cache Home and Workout consume when a job succeeds", async () => {
    mocks.generation.mockResolvedValue(
      create(GetRoadmapGenerationResponseSchema, {
        generation: {
          generationId: "replacement",
          status: RoadmapGenerationStatus.SUCCEEDED,
          roadmapId: "new-plan",
        },
      }),
    );
    mocks.roadmap.mockResolvedValue(
      create(GetActiveRoadmapResponseSchema, { roadmap: { roadmapId: "new-plan" } }),
    );
    const cache = mount();
    await waitFor(() =>
      expect(
        cache.getQueryData<{ roadmap: { roadmapId: string } }>([
          "athlete:1",
          "active-roadmap",
          "detail",
        ])?.roadmap.roadmapId,
      ).toBe("new-plan"),
    );
    expect(mocks.roadmap).toHaveBeenCalledTimes(1);
  });
});
