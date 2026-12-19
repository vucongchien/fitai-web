import { cleanup, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";

import type { WorkoutStatsData } from "@/features/workout-stats/model/workout-stats.types";
import {
  WeeklyMusclesSection,
  WorkoutMetricHero,
  WorkoutStatsPanel,
} from "@/features/workout-stats/ui/workout-stats-panel";

import { renderWithIntl } from "../support/intl";

afterEach(cleanup);

describe(WorkoutStatsPanel, () => {
  const mockData: WorkoutStatsData = {
    adherence: { completed: 3, scheduled: 4, percentage: 75 },
    dateLabel: "3 – 9 August",
    training: {
      status: "ready",
      weeks: [
        {
          weekStart: "2026-08-03",
          label: "Aug 3",
          sessions: 3,
          sets: 27,
          minutes: 140,
          muscles: [
            { muscle: "CHEST", label: "Chest", sets: 12 },
            { muscle: "LATS", label: "Lats", sets: 15 },
          ],
        },
      ],
      strength: [],
      lifetimeSessions: 40,
      lifetimeVolumeKg: 90_000,
      exerciseDetailsUnavailable: false,
      setRange: { min: 10, max: 20 },
    },
  };

  it.each([
    [0, 0, "ready"],
    [0, 4, "ready"],
    [3, 4, "in-progress"],
    [4, 4, "complete"],
  ])("chooses the mascot for %i of %i completed sessions", (completed, scheduled, stage) => {
    const { container } = renderWithIntl(
      <WorkoutStatsPanel
        data={{ ...mockData, adherence: { completed, scheduled, percentage: 0 } }}
      />,
    );
    const mascot = container.querySelector(".progress-ring--action .progress-ring__artwork");
    expect(mascot).toHaveAttribute("src", expect.stringContaining(`/workout-${stage}.webp`));
    expect(mascot).toHaveAttribute("fetchpriority", "high");
    expect(mascot).toHaveAttribute("alt", "");
  });

  it("shows the minutes and sets actually logged this week", () => {
    renderWithIntl(<WorkoutMetricHero data={mockData} />);
    expect(screen.getByText("140 min")).toBeInTheDocument();
    expect(screen.getByText("27")).toBeInTheDocument();
  });

  it("shows dashes when the logged training cannot load", () => {
    renderWithIntl(
      <WorkoutMetricHero data={{ ...mockData, training: { status: "unavailable" } }} />,
    );
    expect(screen.getAllByText("—")).toHaveLength(2);
  });

  it("renders children between the hero and the weekly muscles", () => {
    const { container } = renderWithIntl(
      <WorkoutStatsPanel data={mockData}>
        <div data-testid="week-1-content">Week 1 Sessions</div>
      </WorkoutStatsPanel>,
    );

    const ring = container.querySelector(".progress-ring");
    const childrenNode = screen.getByTestId("week-1-content");
    const musclesHeader = screen.getByRole("heading", { name: /muscles this week/i });

    expect(
      ring!.compareDocumentPosition(childrenNode) & Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
    expect(
      childrenNode.compareDocumentPosition(musclesHeader) & Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
    expect(
      screen.getByText(/2 muscles are in the growth range|Every trained muscle/),
    ).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /12-week progress/ })).toHaveAttribute(
      "href",
      "/progress",
    );
  });

  it("renders children even if workout stats data has an error", () => {
    renderWithIntl(
      <WorkoutStatsPanel
        data={{ ...mockData, error: { type: "CONNECTION_ERROR", message: "gRPC error" } }}
      >
        <div data-testid="week-1-fallback">Week 1 Fallback Content</div>
      </WorkoutStatsPanel>,
    );

    expect(screen.getByTestId("week-1-fallback")).toBeInTheDocument();
    expect(screen.queryByRole("heading", { name: /muscles this week/i })).toBeNull();
  });

  it("hides the weekly muscles when the logged training cannot load", () => {
    const { container } = renderWithIntl(
      <WeeklyMusclesSection data={{ ...mockData, training: { status: "unavailable" } }} />,
    );
    expect(container.firstChild).toBeNull();
  });
});
