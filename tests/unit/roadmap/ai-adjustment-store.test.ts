import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import {
  clearAIAdjustment,
  completeAIAdjustment,
  getAIAdjustmentContext,
  startAIAdjustment,
  subscribeAIAdjustment,
} from "@/features/roadmap/model/ai-adjustment-store";

describe("ai-adjustment-store", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    localStorage.clear();
  });

  afterEach(() => {
    clearAIAdjustment();
    vi.useRealTimers();
  });

  it("returns null when empty or expired", () => {
    expect(getAIAdjustmentContext()).toBeNull();

    localStorage.setItem(
      "fitai_ai_plan_adjustment",
      JSON.stringify({
        isAdjusting: true,
        reason: "injury_reported",
        startedAt: Date.now() - 120_000,
        status: "in_progress",
      }),
    );
    expect(getAIAdjustmentContext()).toBeNull();
    expect(localStorage.getItem("fitai_ai_plan_adjustment")).toBeNull();
  });

  it("starts, notifies subscribers, and auto-completes after 7s", () => {
    const listener = vi.fn();
    const unsubscribe = subscribeAIAdjustment(listener);

    startAIAdjustment({ reason: "injury_reported", muscleGroup: "Shoulder" });
    expect(getAIAdjustmentContext()?.status).toBe("in_progress");
    expect(listener).toHaveBeenCalledWith(
      expect.objectContaining({ status: "in_progress", muscleGroup: "Shoulder" }),
    );

    vi.advanceTimersByTime(7000);
    expect(getAIAdjustmentContext()?.status).toBe("completed");
    expect(listener).toHaveBeenCalledWith(expect.objectContaining({ status: "completed" }));

    unsubscribe();
    clearAIAdjustment();
    expect(getAIAdjustmentContext()).toBeNull();
  });

  it("completeAIAdjustment is idempotent when already completed", () => {
    startAIAdjustment({ reason: "profile_updated", targetWeightKg: 70 });
    completeAIAdjustment();
    const listener = vi.fn();
    const unsub = subscribeAIAdjustment(listener);
    completeAIAdjustment();
    expect(listener).not.toHaveBeenCalled();
    unsub();
  });
});
