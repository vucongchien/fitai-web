import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import type { SessionReport } from "@/features/workout/model/live-session.types";
import { ShareWorkoutModal } from "@/features/workout/ui/live/share-workout-modal";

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
  it("tells the user sharing earns FitCoins once a day", () => {
    render(<ShareWorkoutModal isOpen onClose={vi.fn()} onSuccess={vi.fn()} report={report} />);
    expect(screen.getByText(/earn \+5 FitCoins/i)).toBeInTheDocument();
    expect(screen.getByText(/first share each day/i)).toBeInTheDocument();
  });
});
