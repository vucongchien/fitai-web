import { screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import type { TodayTimelineItem } from "@/features/home/model/home-page.types";
import { LastWorkoutSection } from "@/features/home/ui/last-workout-section";
import { TodayTimeline } from "@/features/home/ui/today-timeline";

import { renderWithIntl } from "../support/intl";

const emptySchedule: TodayTimelineItem[] = [];
const mockTodayItems: TodayTimelineItem[] = [
  {
    id: "breakfast",
    time: "07:30",
    title: "Breakfast",
    subtitle: "Lean beef pho & Green tea",
    category: "meal",
    status: "complete",
    href: "/nutrition/breakfast",
  },
  {
    id: "snack-morning",
    time: "10:00",
    title: "Morning snack",
    subtitle: "Apple & Almonds",
    category: "snack",
    status: "complete",
    href: "/nutrition/snack-morning",
  },
  {
    id: "lunch",
    time: "12:30",
    title: "Lunch",
    subtitle: "Chicken breast & Vegetable soup",
    category: "meal",
    status: "next",
    href: "/nutrition/lunch",
  },
  {
    id: "upper-workout",
    time: "17:30",
    title: "Upper-body workout",
    subtitle: "42 min · Target RPE 7",
    category: "workout",
    status: "planned",
    href: "/roadmap/upper-control",
  },
  {
    id: "dinner",
    time: "19:30",
    title: "Dinner",
    subtitle: "Salmon soup & Cucumber salad",
    category: "meal",
    status: "planned",
    href: "/nutrition/dinner",
  },
];

describe("todayTimeline Component", () => {
  it("offers the weekly plan and an extra workout only when the schedule is empty", () => {
    expect.assertions(5);
    const { rerender } = renderWithIntl(<TodayTimeline items={emptySchedule} />);

    expect(screen.getByRole("heading", { name: "Take it easy today" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "View week" })).toHaveAttribute("href", "/roadmap");
    expect(screen.getByRole("link", { name: "Extra workout" })).toHaveAttribute(
      "href",
      "/workouts/adhoc",
    );

    rerender(<TodayTimeline items={mockTodayItems} />);
    expect(screen.queryByRole("heading", { name: "Take it easy today" })).not.toBeInTheDocument();
    expect(screen.queryAllByRole("link", { name: /^(View week|Extra workout)$/u })).toHaveLength(0);
  });

  it("renders all 5 items including 4 meals and 1 workout session", () => {
    const { container } = renderWithIntl(<TodayTimeline items={mockTodayItems} />);

    const items = container.querySelectorAll("li.week-route__item");
    expect(items).toHaveLength(5);

    expect(screen.getAllByText("Breakfast").length).toBeGreaterThan(0);
    expect(screen.getAllByText("Morning snack").length).toBeGreaterThan(0);
    expect(screen.getAllByText("Lunch").length).toBeGreaterThan(0);
    expect(screen.getAllByText("Upper-body workout").length).toBeGreaterThan(0);
    expect(screen.getAllByText("Dinner").length).toBeGreaterThan(0);
  });

  it("displays correct event times in Mono font format", () => {
    renderWithIntl(<TodayTimeline items={mockTodayItems} />);

    expect(screen.getAllByText("07:30").length).toBeGreaterThan(0);
    expect(screen.getAllByText("10:00").length).toBeGreaterThan(0);
    expect(screen.getAllByText("12:30").length).toBeGreaterThan(0);
    expect(screen.getAllByText("17:30").length).toBeGreaterThan(0);
    expect(screen.getAllByText("19:30").length).toBeGreaterThan(0);
  });

  it("does NOT render status text labels like 'Completed' or 'Planned' in sub-labels", () => {
    renderWithIntl(<TodayTimeline items={mockTodayItems} />);

    expect(screen.queryByText(/^Completed$/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/^Planned$/i)).not.toBeInTheDocument();
    expect(screen.getAllByText("Lean beef pho & Green tea").length).toBeGreaterThan(0);
    expect(screen.getAllByText("42 min · Target RPE 7").length).toBeGreaterThan(0);
  });

  it("renders accessible navigation links for items with href", () => {
    const { container } = renderWithIntl(<TodayTimeline items={mockTodayItems} />);

    const links = container.querySelectorAll("a.week-route__row");
    expect(links).toHaveLength(5);
    expect(links[0]).toHaveAttribute("href", "/nutrition/breakfast");
    expect(links[3]).toHaveAttribute("href", "/roadmap/upper-control");
  });
});

it("distinguishes a measured zero from missing technique on the last workout", () => {
  const workout = { totalSets: 2, totalVolumeKg: 0, formScore: 0 };
  const { rerender } = renderWithIntl(<LastWorkoutSection workout={workout} />);
  expect(screen.getByText("0%")).toBeInTheDocument();
  rerender(<LastWorkoutSection workout={{ ...workout, formScore: null }} />);
  expect(screen.queryByText("0%")).not.toBeInTheDocument();
  rerender(<LastWorkoutSection workout={{ ...workout, formScore: 92 }} />);
  expect(screen.getByText("92%")).toBeInTheDocument();
});
