import { cleanup, fireEvent, render as rtlRender, screen, waitFor, within } from "@testing-library/react";
import { NextIntlClientProvider } from "next-intl";
import type { ReactElement, ReactNode } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";

import commonMessages from "../../../messages/en/common.json";
import liveMessages from "../../../messages/en/live.json";
import type { SessionReport } from "@/features/workout/model/live-session.types";
import { reportStorageKey } from "@/features/workout/model/live-session.types";
import { shareWorkoutSessionAction } from "@/features/workout/server/workout-actions";
import { WorkoutSummaryView } from "@/features/workout/ui/live/workout-summary-view";
import { toast } from "@/shared/ui/toast";

function IntlWrapper({ children }: { children: ReactNode }) {
  return (
    <NextIntlClientProvider
      locale="en"
      messages={{ common: commonMessages, live: liveMessages }}
    >
      {children}
    </NextIntlClientProvider>
  );
}

const render = (ui: ReactElement) => rtlRender(ui, { wrapper: IntlWrapper });

vi.mock("@/features/workout/server/workout-actions", () => ({
  shareWorkoutSessionAction: vi.fn(),
}));
vi.mock("@/shared/ui/toast", () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

const sessionId = "s-1";
const report: SessionReport = {
  sessionId,
  totalSets: 6,
  totalVolumeKg: 1500,
  averageRpe: 7,
  averageFormScore: 90,
  estimatedCalories: 250,
  durationMin: 30,
  hasUnverifiedSets: false,
  personalRecords: [],
  recentAvgVolumeKg: 0,
};

function renderSummary(shareRewardAvailable: boolean) {
  sessionStorage.setItem(reportStorageKey(sessionId), JSON.stringify(report));
  render(<WorkoutSummaryView sessionId={sessionId} shareRewardAvailable={shareRewardAvailable} />);
  return screen.getByRole("button", { name: /share to community/i });
}

describe("WorkoutSummaryView share reward", () => {
  afterEach(() => {
    cleanup();
    sessionStorage.clear();
    vi.clearAllMocks();
  });

  it("shows the +5 FitCoins chip on the share button while today's reward is open", () => {
    const button = renderSummary(true);
    expect(within(button).getByText("+5 FitCoins")).toBeInTheDocument();
  });

  it("hides the chip once today's reward is claimed", () => {
    const button = renderSummary(false);
    expect(within(button).queryByText("+5 FitCoins")).not.toBeInTheDocument();
  });

  it("mentions the coins in the success toast only when they were earned", async () => {
    vi.mocked(shareWorkoutSessionAction).mockResolvedValue({ success: true } as never);
    fireEvent.click(renderSummary(true));
    fireEvent.click(screen.getByRole("button", { name: /share post/i }));
    await waitFor(() =>
      expect(toast.success).toHaveBeenCalledWith("Shared to Community · +5 FitCoins"),
    );
  });

  it("keeps the plain toast when no reward is due", async () => {
    vi.mocked(shareWorkoutSessionAction).mockResolvedValue({ success: true } as never);
    fireEvent.click(renderSummary(false));
    fireEvent.click(screen.getByRole("button", { name: /share post/i }));
    await waitFor(() => expect(toast.success).toHaveBeenCalledWith("Shared to Community"));
  });
});
