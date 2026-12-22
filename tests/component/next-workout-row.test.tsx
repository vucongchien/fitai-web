import { render, screen } from "@testing-library/react";
import { NextIntlClientProvider } from "next-intl";
import { describe, expect, it } from "vitest";

import { NextWorkoutRow } from "@/features/home/ui/next-workout-row";

import home from "../../messages/en/home.json";

function renderIn(timeZone: string) {
  render(
    <NextIntlClientProvider locale="en" messages={{ home }} timeZone={timeZone}>
      <NextWorkoutRow
        workout={{ date: "2026-12-23", href: "/roadmap/a", title: "Chest, Quadriceps, Triceps" }}
      />
    </NextIntlClientProvider>,
  );
}

describe("NextWorkoutRow", () => {
  it.each(["America/Los_Angeles", "UTC", "Asia/Ho_Chi_Minh"])(
    "shows the scheduled calendar day in %s",
    (timeZone) => {
      renderIn(timeZone);
      expect(screen.getByText("Next workout · Wed, Dec 23")).toBeInTheDocument();
    },
  );
});
