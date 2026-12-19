import { fireEvent, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import type {
  ExerciseStrengthSummary,
  TrainingInsights,
  TrainingWeekSummary,
} from "@/features/progress/model/types";
import { KpiSummaryCards } from "@/features/progress/ui/kpi-summary-cards";
import { TrainingTrendSection } from "@/features/progress/ui/training-trend-section";

import { renderWithIntl } from "../../support/intl";

vi.mock("@tanstack/react-charts", () => ({
  Chart: ({ ariaLabel }: { ariaLabel: string }) => (
    <div data-testid="mock-chart" aria-label={ariaLabel} />
  ),
}));

const WEEKS: TrainingWeekSummary[] = [
  {
    weekStart: "2026-11-23",
    label: "Nov 23",
    sessions: 3,
    sets: 25,
    minutes: 150,
    muscles: [{ muscle: "CHEST", label: "Chest", sets: 25 }],
  },
  {
    weekStart: "2026-11-30",
    label: "Nov 30",
    sessions: 2,
    sets: 18,
    minutes: 95,
    muscles: [
      { muscle: "CHEST", label: "Chest", sets: 12 },
      { muscle: "QUADRICEPS", label: "Quadriceps", sets: 6 },
    ],
  },
];

const READY: TrainingInsights = {
  status: "ready",
  weeks: WEEKS,
  strength: [],
  lifetimeSessions: 108,
  lifetimeVolumeKg: 438_000,
  exerciseDetailsUnavailable: false,
  setRange: { min: 10, max: 20 },
};

function renderKpis(
  training: TrainingInsights,
  nutrition?: Parameters<typeof KpiSummaryCards>[0]["nutrition"],
) {
  renderWithIntl(
    <KpiSummaryCards
      currentWeightKg={70}
      targetWeightKg={0}
      currentBodyFatPercent={0}
      targetBodyFatPercent={0}
      streakDays={2}
      training={training}
      entries={[]}
      nutrition={nutrition}
    />,
  );
}

// jsdom keeps a closed popover hidden, so menu items are queried as hidden ones.
describe("training progress cards", () => {
  it("summarises this week against last week and lifetime totals in tonnes", () => {
    renderKpis(READY);

    expect(screen.getByText("This Week")).toBeTruthy();
    expect(screen.getByText("18")).toBeTruthy();
    expect(screen.getByText(/2 sessions · 95 min/)).toBeTruthy();
    expect(screen.getByText(/-7 vs last week/)).toBeTruthy();
    expect(screen.getByText("108 workouts · 438 t lifted")).toBeTruthy();
    expect(screen.queryByText(/% plan/)).toBeNull();
  });

  it("shows sets instead of zero volume for bodyweight-only training", () => {
    renderKpis({ ...READY, lifetimeSessions: 5, lifetimeVolumeKg: 0 });
    expect(screen.getByText("5 workouts · 43 sets done")).toBeTruthy();
  });

  it("falls back to the session count when history predates the loaded weeks", () => {
    renderKpis({ ...READY, lifetimeVolumeKg: 0 });
    expect(screen.getByText("108 workouts so far")).toBeTruthy();
  });

  it("shows dashes instead of zeros when training progress is unavailable", () => {
    renderKpis({ status: "unavailable" });

    expect(screen.getByText("Training summary unavailable")).toBeTruthy();
    expect(screen.getByText("Lifetime totals unavailable")).toBeTruthy();
  });

  it("shows a dash for calorie adherence without a calorie target", () => {
    renderKpis(READY, {
      adherencePercentage: null,
      scoredDays: 3,
      avgDailyCalories: 1800,
      targetDailyCalories: 0,
      loggedDays: 3,
      trend: [],
    });

    expect(screen.getByText("no calorie target set")).toBeTruthy();
  });

  it("opens on this week's sets per muscle with encouraging copy", () => {
    renderWithIntl(
      <TrainingTrendSection
        weeks={WEEKS}
        strength={[]}
        setRange={{ min: 10, max: 20 }}
        exerciseDetailsUnavailable
      />,
    );

    expect(screen.getByRole("tab", { name: "This week" }).getAttribute("aria-selected")).toBe(
      "true",
    );
    expect(screen.getByText(/1 muscle is in the growth range/)).toBeTruthy();
    expect(screen.getByText(/grouped under Other/)).toBeTruthy();
    expect(screen.getAllByText("Quadriceps").length).toBeGreaterThan(0);
    expect(screen.queryByText("Training Trend")).toBeNull();
  });

  it("names the chart of the active tab and explains each bar on hover", () => {
    renderWithIntl(
      <TrainingTrendSection
        weeks={WEEKS}
        strength={[]}
        setRange={{ min: 10, max: 20 }}
        exerciseDetailsUnavailable={false}
      />,
    );

    expect(screen.getByRole("heading", { name: "Sets per muscle this week" })).toBeTruthy();
    expect(screen.getByLabelText("Quadriceps: 6 sets. 4 more to reach 10")).toBeTruthy();
    expect(screen.getByLabelText("Chest: 12 sets. in the growth range")).toBeTruthy();
    fireEvent.click(screen.getByRole("tab", { name: "Sets / week" }));
    expect(screen.getByRole("heading", { name: "Sets per week · last 2 weeks" })).toBeTruthy();
  });

  it("filters the weekly set trend by muscle", () => {
    renderWithIntl(
      <TrainingTrendSection
        weeks={WEEKS}
        strength={[]}
        setRange={{ min: 10, max: 20 }}
        exerciseDetailsUnavailable={false}
      />,
    );

    fireEvent.click(screen.getByRole("tab", { name: "Sets / week" }));
    expect(screen.getByRole("button", { name: "Muscle: All muscles" })).toBeTruthy();
    fireEvent.click(screen.getByRole("menuitemradio", { name: "Quadriceps", hidden: true }));
    expect(screen.getByRole("button", { name: "Muscle: Quadriceps" })).toBeTruthy();
    expect(screen.getByLabelText("Sets logged each week for the selected muscle")).toBeTruthy();
  });

  it("switches to the strength tab and between exercises", () => {
    const strength: ExerciseStrengthSummary[] = [
      {
        exerciseId: "ex-bench",
        name: "Bench Press",
        points: [{ weekStart: "2026-11-30", label: "11-30", oneRepMaxKg: 85 }],
      },
      {
        exerciseId: "ex-squat",
        name: "Squat",
        points: [{ weekStart: "2026-11-30", label: "11-30", oneRepMaxKg: 100 }],
      },
    ];
    renderWithIntl(
      <TrainingTrendSection
        weeks={WEEKS}
        strength={strength}
        setRange={{ min: 10, max: 20 }}
        exerciseDetailsUnavailable={false}
      />,
    );

    fireEvent.click(screen.getByRole("tab", { name: "Strength (1RM)" }));
    expect(screen.getByRole("button", { name: "Exercise: Bench Press" })).toBeTruthy();
    fireEvent.click(screen.getByRole("menuitemradio", { name: "Squat", hidden: true }));
    expect(screen.getByLabelText("Estimated 1-rep max for Squat")).toBeTruthy();
  });

  it("invites a first weighted set when there is no strength data", () => {
    renderWithIntl(
      <TrainingTrendSection
        weeks={WEEKS}
        strength={[]}
        setRange={{ min: 10, max: 20 }}
        exerciseDetailsUnavailable={false}
      />,
    );
    fireEvent.click(screen.getByRole("tab", { name: "Strength (1RM)" }));
    expect(screen.getByText(/Log weighted sets/)).toBeTruthy();
  });
});
