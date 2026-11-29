import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import type { CheckInView } from "@/features/check-in/model/check-in.types";
import { respondToCheckInAction } from "@/features/check-in/server/check-in-actions";
import { CheckInCard } from "@/features/check-in/ui/check-in-card";
import { toast } from "@/shared/ui/toast";

const mockRefresh = vi.fn();
const mockPush = vi.fn();

vi.mock("next/navigation", () => ({
  useRouter: () => ({ refresh: mockRefresh, push: mockPush }),
}));

vi.mock("@/features/check-in/server/check-in-actions", () => ({
  respondToCheckInAction: vi.fn(),
}));

vi.mock("@/shared/ui/toast", () => ({ toast: { error: vi.fn(), success: vi.fn() } }));

const checkIn: CheckInView = {
  id: "ci-1",
  kind: "MISSED_STREAK",
  missedDates: ["Fri 20 Nov", "Sun 22 Nov", "Tue 24 Nov"],
  sessionsToEase: 2,
};

describe("CheckInCard", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("renders headline for coach style", () => {
    render(<CheckInCard checkIn={checkIn} coachStyle="STRICT" />);
    expect(screen.getByText(/Three sessions missed/)).toBeTruthy();
    expect(screen.getByText("Missed: Fri 20 Nov, Sun 22 Nov, Tue 24 Nov")).toBeTruthy();
    expect(screen.getByText("We'll lighten 2 sessions in the next 7 days.")).toBeTruthy();
    expect(screen.getByText("Your plan only changes if you agree.")).toBeTruthy();
  });

  it("hides the lighten line when nothing would be eased", () => {
    render(<CheckInCard checkIn={{ ...checkIn, sessionsToEase: 0 }} coachStyle="STRICT" />);
    expect(screen.queryByText(/We'll lighten/)).toBeNull();
    expect(screen.getByRole("button", { name: "Ease me back in" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Keep my plan" })).toBeTruthy();
  });

  it("ease calls action and shows result", async () => {
    vi.mocked(respondToCheckInAction).mockResolvedValue({ success: true, easedSessions: 2 });
    render(<CheckInCard checkIn={checkIn} coachStyle="MOTIVATIONAL" />);
    fireEvent.click(screen.getByRole("button", { name: "Ease me back in" }));
    await waitFor(() => expect(mockRefresh).toHaveBeenCalled());
    expect(respondToCheckInAction).toHaveBeenCalledWith("ci-1", "EASE");
    expect(toast.success).toHaveBeenCalledWith(
      "Lightened 2 upcoming sessions",
      expect.objectContaining({
        action: expect.objectContaining({ label: "View schedule →" }),
      }),
    );
    const opts = vi.mocked(toast.success).mock.calls[0][1];
    opts?.action?.onClick();
    expect(mockPush).toHaveBeenCalledWith("/roadmap");
  });

  it("toasts plan up to date when nothing was eased", async () => {
    vi.mocked(respondToCheckInAction).mockResolvedValue({ success: true, easedSessions: 0 });
    render(<CheckInCard checkIn={checkIn} coachStyle="MOTIVATIONAL" />);
    fireEvent.click(screen.getByRole("button", { name: "Ease me back in" }));
    await waitFor(() => expect(toast.success).toHaveBeenCalledWith("Your plan is up to date."));
    expect(mockRefresh).toHaveBeenCalled();
  });

  it("keep and close both send KEEP", async () => {
    vi.mocked(respondToCheckInAction).mockResolvedValue({ success: true, easedSessions: 0 });
    const { unmount } = render(<CheckInCard checkIn={checkIn} coachStyle="MOTIVATIONAL" />);
    fireEvent.click(screen.getByRole("button", { name: "Keep my plan" }));
    await waitFor(() => expect(respondToCheckInAction).toHaveBeenCalledWith("ci-1", "KEEP"));
    unmount();
    vi.mocked(respondToCheckInAction).mockClear();
    render(<CheckInCard checkIn={checkIn} coachStyle="MOTIVATIONAL" />);
    fireEvent.click(screen.getByRole("button", { name: "Dismiss" }));
    await waitFor(() => expect(respondToCheckInAction).toHaveBeenCalledWith("ci-1", "KEEP"));
  });

  it("shows expired message on failure", async () => {
    vi.mocked(respondToCheckInAction).mockResolvedValue({
      success: false,
      message: "This suggestion has expired.",
    });
    render(<CheckInCard checkIn={checkIn} coachStyle="MOTIVATIONAL" />);
    fireEvent.click(screen.getByRole("button", { name: "Ease me back in" }));
    await waitFor(() => expect(toast.error).toHaveBeenCalledWith("This suggestion has expired."));
    expect(mockRefresh).toHaveBeenCalled();
  });
});
