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

type Props = Parameters<typeof CoachStatusCard>[0];
const card = (props: Partial<Props>) => (
  <CoachStatusCard
    from="/home"
    generation={null}
    hasActiveRoadmap={false}
    missingForMenu={[]}
    missingForPlan={[]}
    {...props}
  />
);

describe("CoachStatusCard: the one notice on Home", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    generationStore.reset();
  });

  it("an incomplete profile shows one card listing everything still missing", () => {
    render(card({ missingForPlan: ["weight", "equipment"], missingForMenu: ["weight", "height"] }));
    expect(screen.getAllByRole("heading")).toHaveLength(1);
    expect(screen.getByText(/complete your profile/i)).toBeInTheDocument();
    expect(screen.getByText(/your weight, your equipment and your height/i)).toBeInTheDocument();
    expect(screen.getByText(/training plan and daily menu/i)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /complete profile/i })).toHaveAttribute(
      "href",
      "/onboarding?resume=1&from=%2Fhome",
    );
  });

  it("with a plan, only what the menu needs is asked", () => {
    render(card({ hasActiveRoadmap: true, missingForMenu: ["gender"] }));
    expect(screen.getByText(/your gender/i)).toBeInTheDocument();
    expect(screen.getByText(/to get your daily menu/i)).toBeInTheDocument();
  });

  it("while the plan is built, the menu hint stays inside the same card", async () => {
    cancel.mockResolvedValue({ ok: true, generation: gen("cancelled") });
    render(
      card({
        generation: gen("running", { pendingProfileChange: true }),
        missingForMenu: ["height"],
      }),
    );
    expect(screen.getByRole("status")).toHaveTextContent(/building your plan/i);
    expect(screen.getByText(/latest changes will be applied/i)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /add your height/i })).toBeInTheDocument();
    expect(screen.queryByText(/complete your profile/i)).toBeNull();

    fireEvent.click(screen.getByRole("button", { name: /^cancel$/i }));
    expect(cancel).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: /yes, stop/i }));
    await waitFor(() => expect(cancel).toHaveBeenCalledWith("gen-1"));
    expect(await screen.findByText(/you cancelled plan creation/i)).toBeInTheDocument();
  });

  it("shows queued, failed and cancelled apart, each able to start again", async () => {
    const { rerender } = render(card({ generation: gen("queued") }));
    expect(screen.getByRole("status")).toHaveTextContent(/waiting in line/i);

    act(() => generationStore.set(gen("failed")));
    rerender(card({ generation: gen("failed") }));
    expect(screen.getByText(/couldn't create your plan/i)).toBeInTheDocument();

    start.mockResolvedValue({ ok: true, generation: gen("queued", { id: "gen-2" }) });
    fireEvent.click(screen.getByRole("button", { name: /try again/i }));
    await waitFor(() => expect(start).toHaveBeenCalledTimes(1));
    expect(await screen.findByText(/waiting in line/i)).toBeInTheDocument();
  });

  it("stays out of the way once the plan exists and nothing is missing", () => {
    const { container } = render(card({ generation: gen("succeeded"), hasActiveRoadmap: true }));
    expect(container).toBeEmptyDOMElement();
  });
});
