import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { NextIntlClientProvider } from "next-intl";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { onboardingDefaults } from "@/features/onboarding/domain/onboarding-schema";
import { OnboardingFlow } from "@/features/onboarding/ui/onboarding-flow";
import type { OnboardingFlowProps } from "@/features/onboarding/ui/onboarding-flow";
import { Equipment } from "@/shared/api/gen/contracts/supporting/exercise/v1/message/taxonomy_pb";

import enOnboarding from "../../messages/en/onboarding.json";

function renderOnboardingFlow(props: OnboardingFlowProps) {
  return render(
    <NextIntlClientProvider locale="en" messages={{ onboarding: enOnboarding }}>
      <OnboardingFlow {...props} />
    </NextIntlClientProvider>,
  );
}

const mockPush = vi.fn();
vi.mock("next/navigation", () => ({ useRouter: () => ({ push: mockPush, refresh: vi.fn() }) }));

const saveStep = vi.fn();
const startGeneration = vi.fn();
vi.mock("@/features/onboarding/server/onboarding-actions", () => ({
  saveOnboardingStepAction: (...args: unknown[]) => saveStep(...args),
}));
vi.mock("@/features/roadmap/server/coaching-actions", () => ({
  startRoadmapGenerationAction: () => startGeneration(),
}));

window.scrollTo = vi.fn();

const saved = (missingFields: string[]) => ({
  ok: true,
  message: "Saved",
  missingFields,
});

describe("OnboardingFlow: skippable, saved per step, no waiting screen", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    localStorage?.clear?.();
    saveStep.mockResolvedValue(
      saved(["goal", "experience_level", "workout_times", "equipment", "weight"]),
    );
    startGeneration.mockResolvedValue({ ok: true, generation: null });
  });

  it("finish later keeps what the current step holds, finishes onboarding, starts no plan", async () => {
    renderOnboardingFlow({ userId: "usr-1" });
    fireEvent.click(screen.getByRole("button", { name: /build muscle/i }));
    fireEvent.click(screen.getByRole("button", { name: /finish later/i }));

    await waitFor(() => expect(mockPush).toHaveBeenCalledWith("/home", expect.anything()));
    expect(saveStep).toHaveBeenCalledWith(
      expect.objectContaining({ goals: ["build-muscle"] }),
      ["goals"],
      expect.objectContaining({ finish: true }),
    );
    expect(startGeneration).not.toHaveBeenCalled();
  });

  it("once left, the kept page shows no stale steps", async () => {
    renderOnboardingFlow({ userId: "usr-1" });
    fireEvent.click(screen.getByRole("button", { name: /^continue$/i }));
    expect(await screen.findByText(/your current weight and experience/i)).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: /finish later/i }));
    await waitFor(() => expect(mockPush).toHaveBeenCalled());
    // Next keeps this instance for back navigation; the next visit mounts a fresh one.
    expect(await screen.findByLabelText(/loading your answers/i)).toBeInTheDocument();
    expect(screen.queryByText(/step \d+ of/i)).toBeNull();
  });

  it("continue saves only the step's fields; a blank step saves nothing new", async () => {
    renderOnboardingFlow({ userId: "usr-1" });
    expect(screen.getByText(/what are your primary goals/i)).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: /build muscle/i }));
    fireEvent.click(screen.getByRole("button", { name: /^continue$/i }));
    await waitFor(() =>
      expect(saveStep).toHaveBeenCalledWith(
        expect.objectContaining({ goals: ["build-muscle"] }),
        ["goals"],
        expect.objectContaining({ finish: false }),
      ),
    );

    expect(await screen.findByText(/your current weight and experience/i)).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /^skip$/i })).toBeNull();
    saveStep.mockClear();
    fireEvent.click(screen.getByRole("button", { name: /^continue$/i }));
    expect(await screen.findByText(/a few details for your daily menu/i)).toBeInTheDocument();
    expect(saveStep).toHaveBeenCalledWith(
      expect.objectContaining({ weightKg: undefined }),
      ["weightKg", "experienceLevel"],
      expect.objectContaining({ finish: false }),
    );
  });

  it("finishing a profile ready for a plan starts one in the background and leaves at once", async () => {
    saveStep.mockResolvedValue(saved([]));
    renderOnboardingFlow({
      initialValues: { ...onboardingDefaults, equipment: [Equipment.DUMBBELL] },
      missing: ["equipment"],
      resume: true,
      returnTo: "/roadmap",
      userId: "usr-1",
    });

    expect(screen.getByText(/step 1 of 1/i)).toBeInTheDocument();
    expect(screen.getByText(/build around what you have/i)).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: /^finish$/i }));

    await waitFor(() => expect(mockPush).toHaveBeenCalledWith("/roadmap", expect.anything()));
    expect(saveStep).toHaveBeenCalledWith(
      expect.objectContaining({ equipment: [Equipment.DUMBBELL] }),
      ["equipment", "muscleFocus"],
      expect.objectContaining({ finish: true }),
    );
    expect(startGeneration).toHaveBeenCalledTimes(1);
  });

  it("stays on the step when the save fails", async () => {
    saveStep.mockResolvedValue({
      ok: false,
      message: "down",
      missingFields: [],
    });
    renderOnboardingFlow({ userId: "usr-1" });
    fireEvent.click(screen.getByRole("button", { name: /^continue$/i }));
    await waitFor(() => expect(saveStep).toHaveBeenCalled());
    expect(screen.getByText(/what are your primary goals/i)).toBeInTheDocument();
    expect(mockPush).not.toHaveBeenCalled();
  });
});
