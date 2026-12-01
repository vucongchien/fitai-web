import { cleanup, render, screen } from "@testing-library/react";
import { NextIntlClientProvider } from "next-intl";
import { afterEach, describe, expect, it } from "vitest";

import enNutrition from "../../messages/en/nutrition.json";

import { MealTimeline } from "@/features/nutrition/ui/meal-timeline";
import { groupMealsBySlot } from "@/shared/api/bff/aggregate/nutrition-daily";

import { getMockMealRows, MOCK_TODAY } from "../mocks/nutrition-fixtures";

const EN_MESSAGES = { nutrition: enNutrition };

function renderTimeline(slots: ReturnType<typeof groupMealsBySlot>) {
  return render(
    <NextIntlClientProvider locale="en" messages={EN_MESSAGES}>
      <MealTimeline locale="en" messages={EN_MESSAGES} slots={slots} />
    </NextIntlClientProvider>,
  );
}

// This project's vitest config does not enable `globals`, so RTL auto-cleanup is off.
afterEach(cleanup);

describe(MealTimeline, () => {
  const slots = groupMealsBySlot(getMockMealRows(), MOCK_TODAY);

  it("renders all four slots so the day reads as a complete plan", () => {
    renderTimeline(slots);

    expect(screen.getByText("Breakfast")).toBeInTheDocument();
    expect(screen.getByText("Lunch")).toBeInTheDocument();
    expect(screen.getByText("Dinner")).toBeInTheDocument();
    expect(screen.getByText(/^Snack/i)).toBeInTheDocument();
  });

  it("marks an unlogged slot as not logged instead of showing zero calories", () => {
    renderTimeline(slots);

    // The mock logs no dinner today.
    expect(screen.getByText("Not logged")).toBeInTheDocument();
    expect(screen.queryByText("0 kcal")).toBeNull();
  });

  it("shows each logged meal with its clock time", () => {
    renderTimeline(slots);

    expect(screen.getByText("Lean beef pho")).toBeInTheDocument();
    expect(screen.getByText("07:30")).toBeInTheDocument();
  });

  it("sums calories for a slot holding more than one meal", () => {
    renderTimeline(slots);

    // Two snacks: 180 + 210.
    expect(screen.getByText("390 kcal")).toBeInTheDocument();
  });

  it("renders an all-empty day without inventing readings", () => {
    renderTimeline(groupMealsBySlot([], MOCK_TODAY));

    expect(screen.getAllByText("Not logged")).toHaveLength(4);
  });
});
