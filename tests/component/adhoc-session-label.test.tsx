import { screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { TodayTimeline } from "@/features/home/ui/today-timeline";
import { SessionPlanView } from "@/features/roadmap/ui/session-plan-view";
import { WeekRoute } from "@/features/roadmap/ui/week-route";

import { renderWithIntl } from "../support/intl";

vi.mock("@/features/roadmap/hooks/use-ai-adjustment-sync", () => ({
  useAIAdjustmentSync: () => ({ context: null }),
}));

const DESCRIPTION = "A workout you added yourself, outside the coach's plan.";

describe.each([true, false])("session labels when isAdHoc is %s", (isAdHoc) => {
  const shown = isAdHoc ? 1 : 0;

  it("labels it on Home", () => {
    renderWithIntl(
      <TodayTimeline
        items={[
          {
            category: "workout",
            id: "s",
            isAdHoc,
            status: "planned",
            subtitle: isAdHoc ? "" : "Core focus",
            time: "",
            title: "Abdominals",
          },
        ]}
      />,
    );
    expect(screen.queryAllByText("Extra")).toHaveLength(shown);
    expect(screen.queryAllByText(DESCRIPTION)).toHaveLength(shown);
    expect(screen.queryAllByText("Core focus")).toHaveLength(1 - shown);
  });

  it("labels it in the weekly route", () => {
    renderWithIntl(
      <WeekRoute
        sessions={[
          {
            date: "Dec 21",
            day: "Mon",
            duration: null,
            id: "s",
            isAdHoc,
            muscles: ["Abdominals"],
            status: "planned",
            targetRpe: null,
            time: "",
            title: "Abdominals",
          },
        ]}
      />,
    );
    expect(screen.queryAllByText("Extra")).toHaveLength(shown);
  });

  it("labels it on the session page", () => {
    renderWithIntl(
      <SessionPlanView
        data={{
          date: "Dec 21",
          day: "Mon",
          duration: null,
          exercises: [],
          featureNotes: [],
          isAdHoc,
          preSessionChecks: [],
          readinessNote: { description: "", title: "Ready", variant: "safe" },
          sessionDescription: isAdHoc ? "" : "Core focus",
          sessionPlanId: "s",
          startWorkoutHref: "/workouts/live/s",
          targetRpe: null,
          title: "Abdominals",
        }}
      />,
    );
    expect(screen.queryAllByText("Extra")).toHaveLength(shown);
    expect(screen.queryAllByText(DESCRIPTION)).toHaveLength(shown);
    expect(screen.queryAllByText("Core focus")).toHaveLength(1 - shown);
  });
});
