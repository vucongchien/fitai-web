import { describe, expect, it, vi } from "vitest";

import { EMPTY_TELEMETRY } from "@/features/workout/domain/motion-engine";

vi.mock("@/features/workout/model/inference-worker", () => ({
  createInferenceWorker: vi.fn(),
  INFERENCE_WASM_PATH: "/ort/",
  supportsInferenceWorker: vi.fn(() => true),
}));

import { WorkerMotionEngine } from "@/features/workout/domain/worker-motion-engine";

describe("WorkerMotionEngine", () => {
  it("throws when prepare is called without video or spec", async () => {
    const engine = new WorkerMotionEngine();

    await expect(engine.prepare({} as never)).rejects.toThrow(
      "WorkerMotionEngine needs a video element",
    );

    await expect(
      engine.prepare({ video: document.createElement("video") } as never),
    ).rejects.toThrow("WorkerMotionEngine needs a motion specification");
  });
});
