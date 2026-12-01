import { fireEvent, render, screen } from "@testing-library/react";
import { NextIntlClientProvider } from "next-intl";

import enOnboarding from "../../messages/en/onboarding.json";
import { AvailabilityScheduler } from "../../src/features/onboarding/ui/components/scheduler/availability-scheduler";
import type { AvailabilitySchedulerProps } from "../../src/features/onboarding/ui/components/scheduler/availability-scheduler";
import { defaultWeek } from "../../src/features/onboarding/ui/components/scheduler/types";

function renderScheduler(props: AvailabilitySchedulerProps) {
  return render(
    <NextIntlClientProvider locale="en" messages={{ onboarding: enOnboarding }}>
      <AvailabilityScheduler {...props} />
    </NextIntlClientProvider>,
  );
}

describe("availabilityScheduler Component", () => {
  it("renders 7 weekday rows with 3-letter labels", () => {
    renderScheduler({ defaultValue: defaultWeek() });

    expect(screen.getByText("Mon")).toBeInTheDocument();
    expect(screen.getByText("Tue")).toBeInTheDocument();
    expect(screen.getByText("Wed")).toBeInTheDocument();
    expect(screen.getByText("Thu")).toBeInTheDocument();
    expect(screen.getByText("Fri")).toBeInTheDocument();
    expect(screen.getByText("Sat")).toBeInTheDocument();
    expect(screen.getByText("Sun")).toBeInTheDocument();
  });

  it("toggles day availability when switch is clicked", () => {
    const handleChange = vi.fn();
    renderScheduler({ defaultValue: defaultWeek(), onChange: handleChange });

    // Toggle Tue (currently disabled)
    const tuesdayToggle = screen.getByLabelText("Toggle availability for Tue");
    fireEvent.click(tuesdayToggle);

    expect(handleChange).toHaveBeenCalledWith(
      expect.objectContaining({
        tue: expect.objectContaining({ enabled: true }),
      }),
    );
  });

  it("updates start time when select value changes", () => {
    const handleChange = vi.fn();
    renderScheduler({ defaultValue: defaultWeek(), onChange: handleChange });

    const startSelect = screen.getByLabelText("Start time for Mon");
    fireEvent.change(startSelect, { target: { value: "06:00" } });

    expect(handleChange).toHaveBeenCalledWith(
      expect.objectContaining({
        mon: expect.objectContaining({
          ranges: [expect.objectContaining({ start: "06:00" })],
        }),
      }),
    );
  });

  it("updates end time when select value changes", () => {
    const handleChange = vi.fn();
    renderScheduler({ defaultValue: defaultWeek(), onChange: handleChange });

    const endSelect = screen.getByLabelText("End time for Mon");
    fireEvent.change(endSelect, { target: { value: "07:30" } });

    expect(handleChange).toHaveBeenCalledWith(
      expect.objectContaining({
        mon: expect.objectContaining({
          ranges: [expect.objectContaining({ end: "07:30" })],
        }),
      }),
    );
  });

  it("adds a new time slot row underneath when '+' button is clicked", () => {
    const handleChange = vi.fn();
    renderScheduler({ defaultValue: defaultWeek(), onChange: handleChange });

    const addButtons = screen.getAllByRole("button", { name: "Add another time window" });
    expect(addButtons.length).toBeGreaterThan(0);

    // Click '+' on Monday
    fireEvent.click(addButtons[0]);

    expect(handleChange).toHaveBeenCalledWith(
      expect.objectContaining({
        mon: expect.objectContaining({
          ranges: expect.arrayContaining([
            expect.objectContaining({ start: expect.any(String), end: expect.any(String) }),
            expect.objectContaining({ start: expect.any(String), end: expect.any(String) }),
          ]),
        }),
      }),
    );
  });

  it("shows rest day label when day is disabled", () => {
    renderScheduler({ defaultValue: defaultWeek() });
    const restDayLabels = screen.getAllByText("Rest");
    expect(restDayLabels.length).toBeGreaterThan(0);
  });
});
