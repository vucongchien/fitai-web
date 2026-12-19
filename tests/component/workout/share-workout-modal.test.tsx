import { fireEvent, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import type { SessionReport } from "@/features/workout/model/live-session.types";
import { shareWorkoutSessionAction } from "@/features/workout/server/workout-actions";
import { ShareWorkoutModal } from "@/features/workout/ui/live/share-workout-modal";

import { renderWithIntl } from "../../support/intl";

vi.mock("@/features/workout/server/workout-actions", () => ({
  shareWorkoutSessionAction: vi.fn(),
}));

const report: SessionReport = {
  sessionId: "s-1",
  totalSets: 12,
  totalVolumeKg: 3400,
  averageRpe: null,
  averageFormScore: null,
  estimatedCalories: 300,
  durationMin: 45,
  hasUnverifiedSets: false,
  personalRecords: [],
  recentAvgVolumeKg: 0,
};

describe("ShareWorkoutModal", () => {
  beforeEach(() => vi.clearAllMocks());

  it("offers the FitCoins reward when today's reward is still open", () => {
    renderWithIntl(
      <ShareWorkoutModal
        isOpen
        onClose={vi.fn()}
        onSuccess={vi.fn()}
        report={report}
        rewardAvailable
      />,
    );
    expect(screen.getByText("+5 FitCoins")).toBeInTheDocument();
    expect(screen.getByText(/for your first share today/i)).toBeInTheDocument();
  });

  it("says the reward is claimed instead of promising coins again", () => {
    renderWithIntl(
      <ShareWorkoutModal
        isOpen
        onClose={vi.fn()}
        onSuccess={vi.fn()}
        report={report}
        rewardAvailable={false}
      />,
    );
    expect(screen.queryByText("+5 FitCoins")).not.toBeInTheDocument();
    expect(screen.getByText(/today's share reward is already claimed/i)).toBeInTheDocument();
  });

  it("promises no coins for a share only the owner can see", () => {
    renderWithIntl(
      <ShareWorkoutModal
        isOpen
        onClose={vi.fn()}
        onSuccess={vi.fn()}
        report={report}
        rewardAvailable
      />,
    );
    fireEvent.click(screen.getByRole("button", { name: "Only me" }));
    expect(screen.queryByText("+5 FitCoins")).not.toBeInTheDocument();
    expect(screen.getByText(/earns no FitCoins/i)).toBeInTheDocument();
    expect(screen.queryByText(/visible to members/i)).not.toBeInTheDocument();
  });

  it("reports success to the caller", async () => {
    vi.mocked(shareWorkoutSessionAction).mockResolvedValue({ success: true } as never);
    const onSuccess = vi.fn();
    renderWithIntl(
      <ShareWorkoutModal
        isOpen
        onClose={vi.fn()}
        onSuccess={onSuccess}
        report={report}
        rewardAvailable
      />,
    );
    fireEvent.click(screen.getByRole("button", { name: /share post/i }));
    await waitFor(() => expect(onSuccess).toHaveBeenCalled());
  });

  it.each([
    ["Public", "PUBLIC"],
    ["Followers only", "FOLLOWERS_ONLY"],
    ["Only me", "PRIVATE"],
  ])("shares with the %s audience", async (label, visibility) => {
    vi.mocked(shareWorkoutSessionAction).mockResolvedValue({ success: true } as never);
    renderWithIntl(
      <ShareWorkoutModal isOpen onClose={vi.fn()} onSuccess={vi.fn()} report={report} />,
    );
    fireEvent.click(screen.getByRole("button", { name: label }));
    fireEvent.click(screen.getByRole("button", { name: /share post/i }));
    await waitFor(() =>
      expect(shareWorkoutSessionAction).toHaveBeenCalledWith(
        expect.objectContaining({ visibility }),
      ),
    );
  });
});
