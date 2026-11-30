import { create } from "@bufbuild/protobuf";
import type { Client, Transport } from "@connectrpc/connect";
import { Code, ConnectError } from "@connectrpc/connect";
import { beforeEach, describe, expect, it, vi } from "vitest";

import {
  GetRoadmapGenerationResponseSchema,
  RoadmapGenerationStatus,
  StartRoadmapGenerationResponseSchema,
} from "@/shared/api/gen/contracts/core/coaching/v1/message/coaching_messages_pb";
import type { CoachingService } from "@/shared/api/gen/contracts/core/coaching/v1/service/coaching_service_pb";

type CoachingClient = Client<typeof CoachingService>;

const mockStart = vi.fn<CoachingClient["startRoadmapGeneration"]>();
const mockGet = vi.fn<CoachingClient["getRoadmapGeneration"]>();
const mockCancel = vi.fn<CoachingClient["cancelRoadmapGeneration"]>();

vi.mock<typeof import("@connectrpc/connect")>(import("@connectrpc/connect"), async (orig) => ({
  ...(await orig()),
  createClient: () =>
    ({
      startRoadmapGeneration: mockStart,
      getRoadmapGeneration: mockGet,
      cancelRoadmapGeneration: mockCancel,
    }) as never,
}));

vi.mock<typeof import("@/shared/api/server/transport")>(
  import("@/shared/api/server/transport"),
  () => ({ createServerTransport: vi.fn<() => Transport>(() => ({}) as Transport) }),
);

vi.mock<typeof import("@/shared/auth/session")>(import("@/shared/auth/session"), () => ({
  getAccessToken: () => Promise.resolve("token"),
  getAuthenticatedUserId: () => Promise.resolve("usr-1"),
}));

const running = {
  generationId: "gen-1",
  status: RoadmapGenerationStatus.RUNNING,
  createdAt: "2026-11-29T08:00:00Z",
  startedAt: "2026-11-29T08:00:05Z",
  pendingProfileChange: true,
};

describe("roadmap generation actions", () => {
  beforeEach(() => {
    vi.resetModules();
    mockStart.mockReset();
    mockGet.mockReset();
    mockCancel.mockReset();
  });

  it("start returns the generation as a view", async () => {
    mockStart.mockResolvedValue(
      create(StartRoadmapGenerationResponseSchema, { generation: running }),
    );
    const { startRoadmapGenerationAction } =
      await import("@/features/roadmap/server/coaching-actions");

    const res = await startRoadmapGenerationAction();

    expect(res).toEqual({
      ok: true,
      generation: {
        id: "gen-1",
        status: "running",
        error: "",
        createdAt: "2026-11-29T08:00:00Z",
        startedAt: "2026-11-29T08:00:05Z",
        pendingProfileChange: true,
      },
    });
  });

  it("start tells an incomplete profile and an existing roadmap apart", async () => {
    const { startRoadmapGenerationAction } =
      await import("@/features/roadmap/server/coaching-actions");

    mockStart.mockRejectedValueOnce(new ConnectError("missing equipment", Code.FailedPrecondition));
    expect(await startRoadmapGenerationAction()).toMatchObject({ ok: false, reason: "incomplete" });

    mockStart.mockRejectedValueOnce(new ConnectError("exists", Code.AlreadyExists));
    expect(await startRoadmapGenerationAction()).toMatchObject({ ok: false, reason: "exists" });

    mockStart.mockRejectedValueOnce(new Error("boom"));
    expect(await startRoadmapGenerationAction()).toMatchObject({ ok: false, reason: "error" });
  });

  it("get returns null when the athlete never asked for one", async () => {
    mockGet.mockResolvedValue(create(GetRoadmapGenerationResponseSchema, {}));
    const { getRoadmapGenerationAction } =
      await import("@/features/roadmap/server/coaching-actions");

    expect(await getRoadmapGenerationAction()).toBeNull();
  });

  it("cancel sends the generation id", async () => {
    mockCancel.mockResolvedValue(
      create(StartRoadmapGenerationResponseSchema, {
        generation: { ...running, status: RoadmapGenerationStatus.CANCELLED },
      }) as never,
    );
    const { cancelRoadmapGenerationAction } =
      await import("@/features/roadmap/server/coaching-actions");

    const res = await cancelRoadmapGenerationAction("gen-1");

    expect(mockCancel).toHaveBeenCalledWith({ generationId: "gen-1" });
    expect(res).toMatchObject({ ok: true, generation: { status: "cancelled" } });
  });
});
