import { fireEvent, screen } from "@testing-library/react";

import { LogMealForm } from "@/features/nutrition/ui/log-meal-form";
import { toast } from "@/shared/ui/toast";

import { renderWithIntl } from "../support/intl";

vi.mock("@/shared/ui/toast", () => ({
  toast: { error: vi.fn(() => "meal-validation"), dismiss: vi.fn() },
}));

describe(LogMealForm, () => {
  it("renders collapsed trigger button initially", () => {
    renderWithIntl(<LogMealForm slot="breakfast" slotLabel="Breakfast" />);

    const trigger = screen.getByRole("button", {
      name: /log custom meal/i,
    });
    expect(trigger).toBeInTheDocument();
  });

  it("opens form on trigger click and shows meal input and calorie input", () => {
    renderWithIntl(<LogMealForm slot="breakfast" slotLabel="Breakfast" />);

    const trigger = screen.getByRole("button", {
      name: /log custom meal/i,
    });
    fireEvent.click(trigger);

    expect(screen.getByLabelText(/what did you eat\?/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/calories/i)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /add protein, carbs and fat/i })).toBeInTheDocument();
  });

  it("expands macros input fields when 'Add protein, carbs and fat' is clicked", () => {
    renderWithIntl(<LogMealForm slot="lunch" slotLabel="Lunch" />);

    const trigger = screen.getByRole("button", {
      name: /log custom meal/i,
    });
    fireEvent.click(trigger);

    const expandBtn = screen.getByRole("button", {
      name: /add protein, carbs and fat/i,
    });
    fireEvent.click(expandBtn);

    expect(screen.getByLabelText(/protein/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/carbs/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/fat/i)).toBeInTheDocument();
  });

  it("closes form when Cancel button is clicked", () => {
    renderWithIntl(<LogMealForm slot="dinner" slotLabel="Dinner" />);

    const trigger = screen.getByRole("button", {
      name: /log custom meal/i,
    });
    fireEvent.click(trigger);

    const cancelBtn = screen.getByRole("button", { name: /cancel/i });
    fireEvent.click(cancelBtn);

    expect(screen.getByRole("button", { name: /log custom meal/i })).toBeInTheDocument();
    expect(screen.queryByLabelText(/what did you eat\?/i)).not.toBeInTheDocument();
  });

  it("shows custom validation error message when submitting empty meal name", () => {
    renderWithIntl(<LogMealForm slot="breakfast" slotLabel="Breakfast" />);

    const trigger = screen.getByRole("button", {
      name: /log custom meal/i,
    });
    fireEvent.click(trigger);

    const saveBtn = screen.getByRole("button", { name: /save/i });
    fireEvent.click(saveBtn);

    const input = screen.getByRole("textbox", { name: /what did you eat/i });
    expect(toast.error).toHaveBeenCalledWith("Please enter a meal name");
    expect(input).toHaveAttribute("aria-invalid", "true");
    expect(input).toHaveAccessibleDescription("Please enter a meal name");
    expect(input).toHaveFocus();

    fireEvent.change(input, { target: { value: "Rice and chicken" } });
    expect(input).not.toHaveAttribute("aria-invalid");
    expect(input).not.toHaveAttribute("aria-describedby");
    expect(toast.dismiss).toHaveBeenCalledWith("meal-validation", { immediate: true });
  });

  it("marks out-of-range calories without adding an alert below the input", () => {
    renderWithIntl(<LogMealForm slot="breakfast" slotLabel="Breakfast" />);
    fireEvent.click(screen.getByRole("button", { name: /log custom meal/i }));
    fireEvent.change(screen.getByRole("textbox", { name: /what did you eat/i }), {
      target: { value: "Breakfast" },
    });
    const calories = screen.getByRole("spinbutton", { name: /calories/i });
    fireEvent.change(calories, { target: { value: "-1" } });
    fireEvent.click(screen.getByRole("button", { name: /save/i }));

    expect(calories).toHaveAttribute("aria-invalid", "true");
    expect(calories).toHaveFocus();
    expect(toast.error).toHaveBeenCalledWith("Enter calories between 0 and 10,000.");
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });
});
