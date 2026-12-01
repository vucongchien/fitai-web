import { fireEvent, render, screen } from "@testing-library/react";
import { NextIntlClientProvider } from "next-intl";
import type { ComponentProps } from "react";

import enCommon from "../../messages/en/common.json";
import enNutrition from "../../messages/en/nutrition.json";

import { LogMealForm } from "@/features/nutrition/ui/log-meal-form";

const EN_MESSAGES = { common: enCommon, nutrition: enNutrition };

function renderLogMealForm(props: ComponentProps<typeof LogMealForm>) {
  return render(
    <NextIntlClientProvider locale="en" messages={EN_MESSAGES}>
      <LogMealForm {...props} />
    </NextIntlClientProvider>,
  );
}

describe(LogMealForm, () => {
  it("renders collapsed trigger button initially", () => {
    renderLogMealForm({ slot: "breakfast", slotLabel: "Breakfast" });

    const trigger = screen.getByRole("button", {
      name: /log custom meal/i,
    });
    expect(trigger).toBeInTheDocument();
  });

  it("opens form on trigger click and shows meal input and calorie input", () => {
    renderLogMealForm({ slot: "breakfast", slotLabel: "Breakfast" });

    const trigger = screen.getByRole("button", {
      name: /log custom meal/i,
    });
    fireEvent.click(trigger);

    expect(screen.getByLabelText(/what did you eat\?/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/calories/i)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /add protein, carbs and fat/i })).toBeInTheDocument();
  });

  it("expands macros input fields when 'Add protein, carbs and fat' is clicked", () => {
    renderLogMealForm({ slot: "lunch", slotLabel: "Lunch" });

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
    renderLogMealForm({ slot: "dinner", slotLabel: "Dinner" });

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
    renderLogMealForm({ slot: "breakfast", slotLabel: "Breakfast" });

    const trigger = screen.getByRole("button", {
      name: /log custom meal/i,
    });
    fireEvent.click(trigger);

    const saveBtn = screen.getByRole("button", { name: /save/i });
    fireEvent.click(saveBtn);

    expect(screen.getByRole("alert")).toHaveTextContent("Please enter a meal name");
  });
});
