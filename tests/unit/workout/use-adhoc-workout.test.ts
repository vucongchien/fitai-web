import { act, renderHook } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { Equipment } from "@/shared/api/gen/contracts/supporting/exercise/v1/message/taxonomy_pb";

const mockPush = vi.fn();
let mockSearchParams = new URLSearchParams();

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: mockPush }),
  useSearchParams: () => mockSearchParams,
}));

const mockShowToast = vi.fn();
vi.mock("@/shared/ui/toast/toast-context", () => ({
  useToast: () => ({ showToast: mockShowToast }),
}));

vi.mock("@/features/workout/server/workout-actions", () => ({
  beginWorkoutSession: vi.fn(),
}));

import { useAdhocWorkout } from "@/features/workout/model/use-adhoc-workout";

describe("useAdhocWorkout", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockSearchParams = new URLSearchParams();
  });

  it("initializes from initialConfig and computes totalSets and estimatedDuration", () => {
    const { result } = renderHook(() =>
      useAdhocWorkout({
        initialConfig: {
          targetRpe: 7.5,
          defaultExercises: [
            {
              id: "ex-1",
              name: "Squat",
              equipment: Equipment.BARBELL,
              isWeighted: true,
              prescription: "4 × 8",
              rest: "90 sec",
              note: "",
            },
          ],
        },
      }),
    );

    expect(result.current.exerciseList).toHaveLength(1);
    expect(result.current.exerciseList[0].name).toBe("Squat");
    expect(result.current.targetRpe).toBe(7.5);
    expect(result.current.estimatedDuration).toBe(15);
  });

  it("initializes from URL search params when exerciseId/name are provided", () => {
    mockSearchParams = new URLSearchParams({
      exerciseId: "ex-pushup",
      name: "Push-up",
      prescription: "3 × 15",
    });

    const { result } = renderHook(() => useAdhocWorkout());
    expect(result.current.exerciseList).toHaveLength(1);
    expect(result.current.exerciseList[0].id).toContain("ex-pushup");
    expect(result.current.exerciseList[0].name).toBe("Push-up");
  });
});
