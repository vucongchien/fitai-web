import { beforeEach, describe, expect, it } from "vitest";

import { finishedOutcome, generationStore } from "@/features/roadmap/model/generation-store";
import type { RoadmapGenerationView } from "@/features/roadmap/model/roadmap-generation";

const gen = (status: RoadmapGenerationView["status"], id = "gen-1"): RoadmapGenerationView => ({
  id,
  status,
  error: "",
  createdAt: "2026-11-29T08:00:00Z",
  pendingProfileChange: false,
});

describe("generationStore", () => {
  beforeEach(() => generationStore.reset());

  it("announces each outcome once, whichever of push or polling sees it first", () => {
    expect(generationStore.announce("gen-1", "succeeded")).toBe(true);
    expect(generationStore.announce("gen-1", "succeeded")).toBe(false);
    expect(generationStore.announce("gen-2", "succeeded")).toBe(true);
  });

  it("notifies subscribers when the generation changes", () => {
    let calls = 0;
    const stop = generationStore.subscribe(() => calls++);
    generationStore.set(gen("queued"));
    generationStore.set(gen("running"));
    stop();
    generationStore.set(gen("succeeded"));
    expect(calls).toBe(2);
    expect(generationStore.get()?.status).toBe("succeeded");
  });
});

describe("finishedOutcome", () => {
  it("reports a generation that just finished, nothing otherwise", () => {
    expect(finishedOutcome(gen("running"), gen("succeeded"))).toBe("succeeded");
    expect(finishedOutcome(gen("queued"), gen("failed"))).toBe("failed");
    expect(finishedOutcome(gen("running"), gen("running"))).toBeNull();
    expect(finishedOutcome(gen("succeeded"), gen("succeeded"))).toBeNull();
    expect(finishedOutcome(gen("running"), gen("cancelled"))).toBeNull();
    expect(finishedOutcome(null, gen("succeeded"))).toBeNull();
  });
});

describe("push and polling share one announcement", () => {
  beforeEach(() => generationStore.reset());

  it("a push after the watcher announced the outcome shows no second toast", async () => {
    const { noteRoadmapGeneration } = await import("@/shared/push/foreground-push-listener");
    const { announceOutcome } = await import("@/features/roadmap/ui/generation-watcher");
    generationStore.set(gen("running"));

    let refreshed = 0;
    announceOutcome("gen-1", "succeeded", () => refreshed++, false);
    expect(refreshed).toBe(1);
    expect(
      noteRoadmapGeneration({
        eventType: "contracts.core.coaching.v1.event.RoadmapInitiated",
        generationId: "gen-1",
      }),
    ).toBe(false);
  });

  it("a push first marks the generation finished and is shown", async () => {
    const { noteRoadmapGeneration } = await import("@/shared/push/foreground-push-listener");
    generationStore.set(gen("running"));
    expect(
      noteRoadmapGeneration({
        eventType: "contracts.core.coaching.v1.event.RoadmapGenerationFailed",
        generationId: "gen-1",
      }),
    ).toBe(true);
    expect(generationStore.get()?.status).toBe("failed");
    expect(
      noteRoadmapGeneration({ eventType: "contracts.core.workout_execution.v1.event.Other" }),
    ).toBe(true);
  });
});
