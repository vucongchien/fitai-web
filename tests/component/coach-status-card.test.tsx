import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { CoachStatusCard } from "@/features/home/ui/coach-status-card";
import { generationStore } from "@/features/roadmap/model/generation-store";
import type { RoadmapGenerationView } from "@/features/roadmap/model/roadmap-generation";

const start = vi.fn();
const cancel = vi.fn();
vi.mock("@/features/roadmap/server/coaching-actions", () => ({
  startRoadmapGenerationAction: () => start(),
  cancelRoadmapGenerationAction: (id: string) => cancel(id),
}));
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: vi.fn() }) }));

const gen = (
  status: RoadmapGenerationView["status"],
  extra: Partial<RoadmapGenerationView> = {},
) => ({
  id: "gen-1",
  status,
  error: "",
  createdAt: new Date().toISOString(),
  pendingProfileChange: false,
  ...extra,
});

describe("CoachStatusCard", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    generationStore.reset();
  });

  it("asks for the missing details first", () => {
    render(
      <CoachStatusCard
        from="/home"
        generation={null}
        hasActiveRoadmap={false}
        missingForPlan={["weight", "equipment"]}
      />,
    );
    expect(screen.getByText(/needs a few more details/i)).toBeInTheDocument();
    expect(screen.getByText(/your weight and your equipment/i)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /complete profile/i })).toHaveAttribute(
      "href",
      "/onboarding?resume=1&from=%2Fhome",
    );
  });

  it("shows a running generation as a live status with a confirmed cancel", async () => {
    cancel.mockResolvedValue({ ok: true, generation: gen("cancelled") });
    render(
      <CoachStatusCard
        from="/home"
        generation={gen("running", { pendingProfileChange: true })}
        hasActiveRoadmap={false}
        missingForPlan={[]}
      />,
    );
    expect(screen.getByRole("status")).toHaveTextContent(/building your plan/i);
    expect(screen.getByText(/latest changes will be applied/i)).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: /^cancel$/i }));
    expect(cancel).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: /yes, stop/i }));
    await waitFor(() => expect(cancel).toHaveBeenCalledWith("gen-1"));
    expect(await screen.findByText(/you cancelled plan creation/i)).toBeInTheDocument();
  });

  it("shows queued, failed and cancelled apart, each able to start again", async () => {
    const { rerender } = render(
      <CoachStatusCard
        from="/home"
        generation={gen("queued")}
        hasActiveRoadmap={false}
        missingForPlan={[]}
      />,
    );
    expect(screen.getByRole("status")).toHaveTextContent(/waiting in line/i);

    act(() => generationStore.set(gen("failed")));
    rerender(
      <CoachStatusCard
        from="/home"
        generation={gen("failed")}
        hasActiveRoadmap={false}
        missingForPlan={[]}
      />,
    );
    expect(screen.getByText(/couldn't create your plan/i)).toBeInTheDocument();

    start.mockResolvedValue({ ok: true, generation: gen("queued", { id: "gen-2" }) });
    fireEvent.click(screen.getByRole("button", { name: /try again/i }));
    await waitFor(() => expect(start).toHaveBeenCalledTimes(1));
    expect(await screen.findByText(/waiting in line/i)).toBeInTheDocument();
  });

  it("stays out of the way once a plan exists", () => {
    const { container } = render(
      <CoachStatusCard
        from="/home"
        generation={gen("succeeded")}
        hasActiveRoadmap
        missingForPlan={[]}
      />,
    );
    expect(container).toBeEmptyDOMElement();
  });
});
