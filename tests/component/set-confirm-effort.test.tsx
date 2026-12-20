import { fireEvent, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import type { LiveExercise } from "@/features/workout/model/live-session.types";
import { SetConfirmDialog } from "@/features/workout/ui/live/set-confirm-dialog";
import { Equipment } from "@/shared/api/gen/contracts/supporting/exercise/v1/message/taxonomy_pb";

import { renderWithIntl } from "../support/intl";

function showSet(
  overrides: Partial<LiveExercise>,
  measured?: { spec?: { rep_type: "timed" }; aiCountedReps?: number; secondsElapsed?: number },
) {
  const exercise: LiveExercise = {
    breathingCue: "",
    commonMistakes: [],
    durationSeconds: 0,
    equipment: Equipment.BODY_ONLY,
    exerciseId: "squat",
    formCues: [],
    hasAiSupported: true,
    images: [],
    instructions: [],
    isWeighted: false,
    name: "Squat",
    notes: "",
    phase: "main",
    restExerciseSec: 45,
    restSetSec: 60,
    targetReps: 12,
    targetRpe: 7,
    targetSets: 3,
    targetWeightKg: 0,
    ...overrides,
  };
  const onConfirm = vi.fn();
  renderWithIntl(
    <SetConfirmDialog
      currentSet={1}
      totalSets={3}
      exercise={exercise}
      onClose={vi.fn()}
      onConfirm={onConfirm}
      {...measured}
    />,
  );
  return { onConfirm, save: screen.getByRole("button", { name: /confirm & save set/i }) };
}

describe("Set confirmation", () => {
  beforeEach(() => {
    HTMLDialogElement.prototype.showModal = function () {
      this.open = true;
    };
    HTMLDialogElement.prototype.close = function () {
      this.open = false;
    };
  });

  it("keeps verified seconds in a timed exercise without a duration target", () => {
    const { save, onConfirm } = showSet(
      { durationSeconds: 0, targetReps: 0 },
      { spec: { rep_type: "timed" }, secondsElapsed: 17 },
    );
    fireEvent.click(save);
    expect(onConfirm).toHaveBeenCalledWith({ actualSeconds: 17, weightKg: 0 });
  });
  it("requires an actual quantity and never treats the target effort as a rating", () => {
    const { save, onConfirm } = showSet({});
    const reps = screen.getByLabelText("Actual Completed Reps");
    expect(reps).toHaveValue(null);
    expect(save).toBeDisabled();
    expect(screen.getByText("Unrated")).toBeVisible();
    fireEvent.change(reps, { target: { value: "9" } });
    fireEvent.click(save);
    expect(onConfirm).toHaveBeenCalledWith({ actualReps: 9, weightKg: 0 });
  });

  it("keeps measured reps, waits for actual weight and accepts explicit effort", () => {
    const { save, onConfirm } = showSet(
      { isWeighted: true, targetWeightKg: 25 },
      { aiCountedReps: 6 },
    );
    expect(screen.getByLabelText("Actual Completed Reps")).toHaveValue(6);
    expect(save).toBeDisabled();
    fireEvent.change(screen.getByLabelText(/Actual weight/i), { target: { value: "15" } });
    fireEvent.click(screen.getByRole("button", { name: /Moderate/ }));
    fireEvent.click(save);
    expect(onConfirm).toHaveBeenCalledWith({ actualReps: 6, weightKg: 15, rpe: 6 });
  });

  it("does not substitute the planned time or a one-second minimum for missing time", () => {
    const { save, onConfirm } = showSet(
      { durationSeconds: 60, targetReps: 0 },
      { secondsElapsed: 0 },
    );
    const time = screen.getByLabelText(/Actual Duration/i);
    expect(time).toHaveValue(null);
    expect(save).toBeDisabled();
    fireEvent.change(time, { target: { value: "18" } });
    fireEvent.click(save);
    expect(onConfirm).toHaveBeenCalledWith({ actualSeconds: 18, weightKg: 0 });
  });
});
