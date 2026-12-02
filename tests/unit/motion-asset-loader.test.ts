import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import {
  clearMotionAssetMemoryCache,
  hasCachedMotionAsset,
  preloadMotionAssets,
} from "@/features/workout/domain/motion-asset-loader";

describe("motion-asset-loader (Pre-flight Cache & Preload)", () => {
  const originalFetch = globalThis.fetch;

  beforeEach(() => {
    clearMotionAssetMemoryCache();
  });

  afterEach(() => {
    globalThis.fetch = originalFetch;
    clearMotionAssetMemoryCache();
  });

  it("solo mode checks cache and downloads ONLY dialogue JSON (does not download rule JSON)", async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      clone: () => ({ json: async () => ({ exercise: "squat", voice_feedbacks: {} }) }),
      json: async () => ({ exercise: "squat", voice_feedbacks: { ERR_SQUAT_DEPTH: {} } }),
      ok: true,
    });
    globalThis.fetch = fetchMock;

    expect(await hasCachedMotionAsset("/models/dialogue/squat_dialogue.json")).toBe(false);

    const first = await preloadMotionAssets({
      dialogueUrl: "/models/dialogue/squat_dialogue.json",
      exerciseId: "squat",
      mode: "solo",
      rulesUrl: "/models/rules/squat_rule.json",
    });

    expect(first.rule).toBeNull();
    expect(first.ruleUrl).toBe("");
    expect(first.dialogue?.exercise).toBe("squat");
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(fetchMock).toHaveBeenCalledWith(
      "/models/dialogue/squat_dialogue.json",
      expect.objectContaining({ signal: expect.any(AbortSignal) }),
    );
    expect(await hasCachedMotionAsset("/models/dialogue/squat_dialogue.json")).toBe(true);

    // Second call hits cache — zero additional network fetches
    const second = await preloadMotionAssets({
      dialogueUrl: "/models/dialogue/squat_dialogue.json",
      exerciseId: "squat",
      mode: "solo",
    });
    expect(second.dialogue?.exercise).toBe("squat");
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("ai mode checks cache and downloads BOTH rule and dialogue JSON in parallel", async () => {
    const fetchMock = vi.fn().mockImplementation(async (url: string) => ({
      clone: () => ({ json: async () => ({}) }),
      json: async () =>
        url.includes("_rule.json")
          ? { exercise: "plank", schema_version: "2.0" }
          : { exercise: "plank", voice_feedbacks: { ERR_HIP_SAG_ANGLE: {} } },
      ok: true,
    }));
    globalThis.fetch = fetchMock;

    const result = await preloadMotionAssets({
      dialogueUrl: "/models/dialogue/plank_dialogue.json",
      exerciseId: "plank",
      mode: "ai",
      rulesUrl: "/models/rules/plank_rule.json",
    });

    expect(result.rule?.schema_version).toBe("2.0");
    expect(result.dialogue?.exercise).toBe("plank");
    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(await hasCachedMotionAsset("/models/rules/plank_rule.json")).toBe(true);
    expect(await hasCachedMotionAsset("/models/dialogue/plank_dialogue.json")).toBe(true);

    // Subsequent call uses cached rule & dialogue with 0 network requests
    await preloadMotionAssets({
      dialogueUrl: "/models/dialogue/plank_dialogue.json",
      exerciseId: "plank",
      mode: "ai",
      rulesUrl: "/models/rules/plank_rule.json",
    });
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });
});
