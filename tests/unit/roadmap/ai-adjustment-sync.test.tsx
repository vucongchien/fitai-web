import { act, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

import { useAIAdjustmentSync } from "@/features/roadmap/hooks/use-ai-adjustment-sync";
import {
  clearAIAdjustment,
  consumeCachedPlanStale,
  startAIAdjustment,
} from "@/features/roadmap/model/ai-adjustment-store";

const refresh = vi.hoisted(() => vi.fn());
const router = vi.hoisted(() => ({ refresh }));
vi.mock("next/navigation", () => ({ useRouter: () => router }));

beforeEach(() => {
  vi.useFakeTimers();
  localStorage.clear();
  refresh.mockReset();
  consumeCachedPlanStale();
});

afterEach(() => {
  clearAIAdjustment();
  vi.useRealTimers();
});

it("refreshes once when a plan page opens after an adjustment finished elsewhere", () => {
  startAIAdjustment({ reason: "injury_reported" });
  // Past the 60s context lifetime, but within the 5-minute client cache.
  vi.advanceTimersByTime(120_000);

  const first = renderHook(() => useAIAdjustmentSync());
  expect(refresh).toHaveBeenCalledTimes(1);

  first.unmount();
  renderHook(() => useAIAdjustmentSync());
  expect(refresh).toHaveBeenCalledTimes(1);
});

it("refreshes once when the adjustment finishes while a plan page is open", () => {
  const first = renderHook(() => useAIAdjustmentSync());
  act(() => startAIAdjustment({ reason: "injury_reported" }));
  act(() => vi.advanceTimersByTime(7000));
  expect(refresh).toHaveBeenCalledTimes(1);

  first.unmount();
  renderHook(() => useAIAdjustmentSync());
  expect(refresh).toHaveBeenCalledTimes(1);
});

it("does not refresh when nothing was adjusted", () => {
  renderHook(() => useAIAdjustmentSync());
  expect(refresh).not.toHaveBeenCalled();
});
