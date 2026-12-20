import { cleanup } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";

import type { NutritionPageData } from "@/features/nutrition/model/nutrition-page.types";
import { NutritionView } from "@/features/nutrition/ui/nutrition-view";

import { renderWithIntl } from "../support/intl";

afterEach(cleanup);

describe(NutritionView, () => {
  const mockData: NutritionPageData = {
    calorieSeries: [{ calories: 2000, key: "2026-08-06" }],
    caloriesAverage: 1950,
    caloriesTargetPerDay: 2000,
    dateLabel: "Thursday 6 August",
    daysLogged: 5,
    macros: [
      { gramsPerDay: 150, label: "Protein" },
      { gramsPerDay: 220, label: "Carbs" },
      { gramsPerDay: 65, label: "Fat" },
    ],
    mealsLogged: 12,
    slots: [],
    todayStats: { calories: 0, carbs: 0, fat: 0, protein: 0, targetCalories: 2000 },
  };

  it("leaves out the target and comparison when no daily target is set", () => {
    const { getByText, queryByText } = renderWithIntl(
      <NutritionView
        data={{
          ...mockData,
          caloriesTargetPerDay: 0,
          todayStats: { ...mockData.todayStats, targetCalories: 0 },
        }}
      />,
    );
    expect(getByText("No daily calorie target set")).toBeInTheDocument();
    expect(queryByText("Target")).toBeNull();
    expect(queryByText("vs target")).toBeNull();
  });

  it.each([
    [0, 2000, "ready"],
    [1450, 2000, "in-progress"],
    [1999, 2000, "in-progress"],
    [2000, 2000, "complete"],
    [2100, 2000, "complete"],
    [2100, 0, "in-progress"],
  ])("chooses the mascot for %i kcal against a %i kcal target", (calories, target, stage) => {
    const { container } = renderWithIntl(
      <NutritionView
        data={{
          ...mockData,
          caloriesTargetPerDay: target,
          todayStats: { ...mockData.todayStats, calories, targetCalories: target },
        }}
      />,
    );
    const mascot = container.querySelector(".progress-ring--recovery .progress-ring__artwork");
    expect(mascot).toHaveAttribute("src", expect.stringContaining(`/nutrition-${stage}.webp`));
    expect(mascot).toHaveAttribute("fetchpriority", "high");
    expect(mascot).toHaveAttribute("alt", "");
    expect(mascot).toHaveAttribute("draggable", "false");
    expect(mascot).toHaveClass("pointer-events-none", "select-none");
  });
});
