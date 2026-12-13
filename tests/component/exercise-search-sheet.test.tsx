import { act, fireEvent, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { EMPTY_FILTERS, type ExerciseSummary } from "@/features/exercise/domain/exercise";
import { toExerciseResult } from "@/features/workout/model/adhoc-types";
import { ExerciseSearchSheet } from "@/features/workout/ui/exercise-search-sheet";
import {
  Equipment,
  ExerciseCategory,
  ExerciseForce,
  ExerciseLevel,
  ExerciseMechanic,
  MuscleGroup,
} from "@/shared/api/gen/contracts/supporting/exercise/v1/message/taxonomy_pb";

import { renderWithIntl } from "../support/intl";

const mockSearchExercisesServerAction = vi.fn();

vi.mock("@/features/exercise/server/catalog-actions", () => ({
  searchExercisesServerAction: (...args: unknown[]) => mockSearchExercisesServerAction(...args),
}));

const BENCH_PRESS: ExerciseSummary = {
  id: "ex-bench",
  name: "Barbell Bench Press",
  slug: "barbell-bench-press",
  primaryMuscle: MuscleGroup.CHEST,
  secondaryMuscles: [MuscleGroup.TRICEPS],
  equipment: Equipment.BARBELL,
  category: ExerciseCategory.STRENGTH,
  level: ExerciseLevel.INTERMEDIATE,
  force: ExerciseForce.PUSH,
  mechanic: ExerciseMechanic.COMPOUND,
  instructions: ["Keep shoulder blades retracted."],
  images: [],
  videoUrl: "",
  defaultRestSeconds: 90,
  hasAiSupported: true,
  motionSlug: "bench_press",
};

const DUMBBELL_CURL: ExerciseSummary = {
  id: "ex-curl",
  name: "Dumbbell Bicep Curl",
  slug: "dumbbell-bicep-curl",
  primaryMuscle: MuscleGroup.BICEPS,
  secondaryMuscles: [],
  equipment: Equipment.DUMBBELL,
  category: ExerciseCategory.STRENGTH,
  level: ExerciseLevel.BEGINNER,
  force: ExerciseForce.PULL,
  mechanic: ExerciseMechanic.ISOLATION,
  instructions: ["Keep elbows tucked."],
  images: [],
  videoUrl: "",
  defaultRestSeconds: 60,
  hasAiSupported: false,
  motionSlug: "",
};

const BACK_SQUAT: ExerciseSummary = {
  id: "ex-squat",
  name: "Back Squat",
  slug: "back-squat",
  primaryMuscle: MuscleGroup.QUADRICEPS,
  secondaryMuscles: [MuscleGroup.GLUTES],
  equipment: Equipment.BARBELL,
  category: ExerciseCategory.STRENGTH,
  level: ExerciseLevel.INTERMEDIATE,
  force: ExerciseForce.PUSH,
  mechanic: ExerciseMechanic.COMPOUND,
  instructions: ["Drive knees out."],
  images: [],
  videoUrl: "",
  defaultRestSeconds: 120,
  hasAiSupported: true,
  motionSlug: "squat",
};

describe("ExerciseSearchSheet", () => {
  beforeEach(() => {
    mockSearchExercisesServerAction.mockReset();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("does not render or call search action when closed", () => {
    renderWithIntl(
      <ExerciseSearchSheet isOpen={false} onAddExercise={vi.fn()} onClose={vi.fn()} />,
    );

    expect(screen.queryByRole("dialog")).toBeNull();
    expect(mockSearchExercisesServerAction).not.toHaveBeenCalled();
  });

  it("fetches initial catalog at most once when opened without initialExercises (no infinite loop)", async () => {
    mockSearchExercisesServerAction.mockResolvedValue([BENCH_PRESS]);
    const onAddExercise = vi.fn();

    const { rerender } = renderWithIntl(
      <ExerciseSearchSheet isOpen={true} onAddExercise={onAddExercise} onClose={() => undefined} />,
    );

    await waitFor(() => {
      expect(screen.getByText("Barbell Bench Press")).toBeInTheDocument();
    });

    // Simulate parent re-rendering with a fresh inline onClose callback.
    rerender(
      <ExerciseSearchSheet isOpen={true} onAddExercise={onAddExercise} onClose={() => undefined} />,
    );

    await act(async () => {
      await Promise.resolve();
    });

    expect(mockSearchExercisesServerAction).toHaveBeenCalledTimes(1);
    expect(mockSearchExercisesServerAction).toHaveBeenCalledWith(EMPTY_FILTERS);
  });

  it("renders preloaded initialExercises immediately without calling server action on open", () => {
    renderWithIntl(
      <ExerciseSearchSheet
        initialExercises={[BENCH_PRESS, BACK_SQUAT]}
        isOpen={true}
        onAddExercise={vi.fn()}
        onClose={vi.fn()}
      />,
    );

    expect(screen.getByText("Barbell Bench Press")).toBeInTheDocument();
    expect(screen.getByText("Back Squat")).toBeInTheDocument();
    expect(mockSearchExercisesServerAction).not.toHaveBeenCalled();
  });

  it("filters client-side immediately on keystroke without wiping the list while debounced server sync is pending", async () => {
    vi.useFakeTimers();
    let resolveServer!: (value: ExerciseSummary[]) => void;
    mockSearchExercisesServerAction.mockImplementationOnce(
      () =>
        new Promise<ExerciseSummary[]>((resolve) => {
          resolveServer = resolve;
        }),
    );

    renderWithIntl(
      <ExerciseSearchSheet
        initialExercises={[BENCH_PRESS, BACK_SQUAT]}
        isOpen={true}
        onAddExercise={vi.fn()}
        onClose={vi.fn()}
      />,
    );

    const input = screen.getByRole("searchbox");
    fireEvent.change(input, { target: { value: "squat" } });

    // Instant client-side filter: Back Squat stays visible, Bench Press filtered out, no server call yet.
    expect(screen.getByText("Back Squat")).toBeInTheDocument();
    expect(screen.queryByText("Barbell Bench Press")).not.toBeInTheDocument();
    expect(mockSearchExercisesServerAction).not.toHaveBeenCalled();

    // Advance past debounce: server request is now in flight, yet Back Squat MUST remain rendered (no jitter/wipe).
    await act(async () => {
      await vi.advanceTimersByTimeAsync(250);
    });

    expect(mockSearchExercisesServerAction).toHaveBeenCalledTimes(1);
    expect(mockSearchExercisesServerAction).toHaveBeenCalledWith({ ...EMPTY_FILTERS, q: "squat" });
    expect(screen.getByText("Back Squat")).toBeInTheDocument();

    await act(async () => {
      resolveServer([BACK_SQUAT]);
      await Promise.resolve();
    });

    // Clearing restores initialExercises without another server call.
    fireEvent.change(input, { target: { value: "" } });
    await act(async () => {
      await vi.advanceTimersByTimeAsync(250);
    });

    expect(mockSearchExercisesServerAction).toHaveBeenCalledTimes(1);
    expect(screen.getByText("Barbell Bench Press")).toBeInTheDocument();
    expect(screen.getByText("Back Squat")).toBeInTheDocument();
  });

  it("supports filtering by facets via FilterPanel and clearing active filter chips", async () => {
    mockSearchExercisesServerAction.mockResolvedValue([DUMBBELL_CURL]);

    renderWithIntl(
      <ExerciseSearchSheet
        initialExercises={[BENCH_PRESS, DUMBBELL_CURL, BACK_SQUAT]}
        isOpen={true}
        onAddExercise={vi.fn()}
        onClose={vi.fn()}
      />,
    );

    // Open FilterPanel
    fireEvent.click(screen.getByRole("button", { name: /^Filters/i }));
    fireEvent.click(screen.getByRole("button", { name: "Dumbbell" }));

    // Client-side filter applies immediately.
    expect(screen.getByText("Dumbbell Bicep Curl")).toBeInTheDocument();
    expect(screen.queryByText("Barbell Bench Press")).not.toBeInTheDocument();

    // Server sync runs with the selected equipment filter.
    await waitFor(() => {
      expect(mockSearchExercisesServerAction).toHaveBeenCalledWith({
        ...EMPTY_FILTERS,
        equipment: [Equipment.DUMBBELL],
      });
    });

    // Close FilterPanel and verify active chip can remove the filter.
    fireEvent.click(screen.getByRole("button", { name: /Show 1/i }));
    fireEvent.click(screen.getByRole("button", { name: "Remove Dumbbell filter" }));

    expect(screen.getByText("Barbell Bench Press")).toBeInTheDocument();
    expect(screen.getByText("Back Squat")).toBeInTheDocument();
  });

  it("ignores stale out-of-order search responses when user types faster than the server", async () => {
    vi.useFakeTimers();
    let resolveSlow!: (value: ExerciseSummary[]) => void;
    let resolveFast!: (value: ExerciseSummary[]) => void;

    mockSearchExercisesServerAction
      .mockImplementationOnce(
        () =>
          new Promise<ExerciseSummary[]>((resolve) => {
            resolveSlow = resolve;
          }),
      )
      .mockImplementationOnce(
        () =>
          new Promise<ExerciseSummary[]>((resolve) => {
            resolveFast = resolve;
          }),
      );

    renderWithIntl(
      <ExerciseSearchSheet
        initialExercises={[BENCH_PRESS, BACK_SQUAT]}
        isOpen={true}
        onAddExercise={vi.fn()}
        onClose={vi.fn()}
      />,
    );

    const input = screen.getByRole("searchbox");

    fireEvent.change(input, { target: { value: "bench" } });
    await act(async () => {
      await vi.advanceTimersByTimeAsync(250);
    });

    fireEvent.change(input, { target: { value: "squat" } });
    await act(async () => {
      await vi.advanceTimersByTimeAsync(250);
    });

    await act(async () => {
      resolveFast([BACK_SQUAT]);
      await Promise.resolve();
    });
    expect(screen.getByText("Back Squat")).toBeInTheDocument();

    // Older slow response arrives later and must be dropped.
    await act(async () => {
      resolveSlow([BENCH_PRESS]);
      await Promise.resolve();
    });
    expect(screen.getByText("Back Squat")).toBeInTheDocument();
    expect(screen.queryByText("Barbell Bench Press")).not.toBeInTheDocument();
  });

  it("maps selected ExerciseSummary to ExerciseResult and closes on selection or Escape", () => {
    const onAddExercise = vi.fn();
    const onClose = vi.fn();

    renderWithIntl(
      <ExerciseSearchSheet
        initialExercises={[BENCH_PRESS]}
        isOpen={true}
        onAddExercise={onAddExercise}
        onClose={onClose}
      />,
    );

    fireEvent.click(screen.getByRole("button", { name: "Add Barbell Bench Press" }));
    expect(onAddExercise).toHaveBeenCalledExactlyOnceWith(toExerciseResult(BENCH_PRESS));
    expect(onClose).toHaveBeenCalledTimes(1);

    fireEvent.keyDown(globalThis, { key: "Escape" });
    expect(onClose).toHaveBeenCalledTimes(2);
  });
});
