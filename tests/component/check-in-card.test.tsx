import { fireEvent, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import type { CheckInView } from "@/features/check-in/model/check-in.types";
import { respondToCheckInAction } from "@/features/check-in/server/check-in-actions";
import { CheckInCard } from "@/features/check-in/ui/check-in-card";
import { toast } from "@/shared/ui/toast";

import { renderWithIntl } from "../support/intl";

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
    renderWithIntl(<CheckInCard checkIn={checkIn} coachStyle="STRICT" />);
    expect(screen.getByText(/Three sessions missed/)).toBeTruthy();
    expect(screen.getByText("Missed: Fri 20 Nov, Sun 22 Nov, Tue 24 Nov")).toBeTruthy();
    expect(screen.getByText("We'll lighten 2 sessions in the next 7 days.")).toBeTruthy();
    expect(screen.getByText("Your plan only changes if you agree.")).toBeTruthy();
  });

  it("hides the lighten line when nothing would be eased", () => {
    renderWithIntl(<CheckInCard checkIn={{ ...checkIn, sessionsToEase: 0 }} coachStyle="STRICT" />);
    expect(screen.queryByText(/We'll lighten/)).toBeNull();
    expect(screen.getByRole("button", { name: "Ease me back in" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Keep my plan" })).toBeTruthy();
  });

  it("ease calls action and shows result", async () => {
    vi.mocked(respondToCheckInAction).mockResolvedValue({ success: true, easedSessions: 2 });
    renderWithIntl(<CheckInCard checkIn={checkIn} coachStyle="MOTIVATIONAL" />);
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
    renderWithIntl(<CheckInCard checkIn={checkIn} coachStyle="MOTIVATIONAL" />);
    fireEvent.click(screen.getByRole("button", { name: "Ease me back in" }));
    await waitFor(() => expect(toast.success).toHaveBeenCalledWith("Your plan is up to date."));
    expect(mockRefresh).toHaveBeenCalled();
  });

  it("keep and close both send KEEP", async () => {
    vi.mocked(respondToCheckInAction).mockResolvedValue({ success: true, easedSessions: 0 });
    const { unmount } = renderWithIntl(<CheckInCard checkIn={checkIn} coachStyle="MOTIVATIONAL" />);
    fireEvent.click(screen.getByRole("button", { name: "Keep my plan" }));
    await waitFor(() => expect(respondToCheckInAction).toHaveBeenCalledWith("ci-1", "KEEP"));
    unmount();
    vi.mocked(respondToCheckInAction).mockClear();
    renderWithIntl(<CheckInCard checkIn={checkIn} coachStyle="MOTIVATIONAL" />);
    fireEvent.click(screen.getByRole("button", { name: "Dismiss" }));
    await waitFor(() => expect(respondToCheckInAction).toHaveBeenCalledWith("ci-1", "KEEP"));
  });

  it("shows unavailable message on failure", async () => {
    vi.mocked(respondToCheckInAction).mockResolvedValue({
      success: false,
      message: "This suggestion is no longer available.",
    });
    renderWithIntl(<CheckInCard checkIn={checkIn} coachStyle="MOTIVATIONAL" />);
    fireEvent.click(screen.getByRole("button", { name: "Ease me back in" }));
    await waitFor(() =>
      expect(toast.error).toHaveBeenCalledWith("This suggestion is no longer available."),
    );
    expect(mockRefresh).toHaveBeenCalled();
  });
});

const stuck: Extract<CheckInView, { kind: "STUCK_SLOT" }> = {
  id: "ci-2",
  kind: "STUCK_SLOT",
  missedDates: ["Wed 4 Nov", "Wed 11 Nov", "Wed 18 Nov"],
  day: "Wednesday",
  time: "17:30–19:00",
  moveOptions: [1, 2, 4],
  canRemove: true,
};

describe("CheckInCard stuck slot", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(respondToCheckInAction).mockResolvedValue({ success: true });
  });

  it.each([
    ["MOTIVATIONAL", "Wednesdays don't seem to work for you. Want to move that session?"],
    ["STRICT", "You've missed Wednesday three weeks running. Let's fix the schedule."],
    [
      "SCIENTIFIC",
      "Three missed Wednesday sessions in a row point to a schedule conflict. Moving the slot keeps your training consistent.",
    ],
  ])("renders the %s headline", (style, headline) => {
    renderWithIntl(<CheckInCard checkIn={stuck} coachStyle={style} />);
    expect(screen.getByText(headline)).toBeTruthy();
    expect(
      screen.getByText("Missed Wednesday 17:30–19:00: Wed 4 Nov, Wed 11 Nov, Wed 18 Nov"),
    ).toBeTruthy();
    expect(screen.getByText("Same time: 17:30–19:00")).toBeTruthy();
    expect(screen.getByText("Your schedule only changes if you agree.")).toBeTruthy();
  });

  it("renders a chip per move option only", () => {
    renderWithIntl(<CheckInCard checkIn={stuck} coachStyle="STRICT" />);
    expect(screen.getAllByRole("radio").map((r) => r.textContent)).toEqual(["Mon", "Tue", "Thu"]);
  });

  it("hides the move row without options", () => {
    renderWithIntl(<CheckInCard checkIn={{ ...stuck, moveOptions: [] }} coachStyle="STRICT" />);
    expect(screen.queryByText("Move to:")).toBeNull();
    expect(screen.queryByRole("button", { name: "Move session" })).toBeNull();
  });

  it("disables Move session until a chip is picked, then sends MOVE", async () => {
    renderWithIntl(<CheckInCard checkIn={stuck} coachStyle="STRICT" />);
    const move = screen.getByRole("button", { name: "Move session" }) as HTMLButtonElement;
    expect(move.disabled).toBe(true);
    fireEvent.click(screen.getByRole("radio", { name: "Thu" }));
    expect(move.disabled).toBe(false);
    fireEvent.click(move);
    await waitFor(() => expect(respondToCheckInAction).toHaveBeenCalledWith("ci-2", "MOVE", 4));
    expect(toast.success).toHaveBeenCalledWith("Moved to Thursday. Your plan is being updated.");
    expect(mockRefresh).toHaveBeenCalled();
  });

  it("removes the slot with a toast", async () => {
    renderWithIntl(<CheckInCard checkIn={stuck} coachStyle="STRICT" />);
    fireEvent.click(screen.getByRole("button", { name: "Remove Wednesday" }));
    await waitFor(() => expect(respondToCheckInAction).toHaveBeenCalledWith("ci-2", "REMOVE"));
    expect(toast.success).toHaveBeenCalledWith(
      "Removed Wednesday from your schedule. Your plan is being updated.",
    );
  });

  it("hides Remove when it is not allowed", () => {
    renderWithIntl(<CheckInCard checkIn={{ ...stuck, canRemove: false }} coachStyle="STRICT" />);
    expect(screen.queryByRole("button", { name: "Remove Wednesday" })).toBeNull();
  });

  it("keep and close both send KEEP without a toast", async () => {
    const { unmount } = renderWithIntl(<CheckInCard checkIn={stuck} coachStyle="STRICT" />);
    fireEvent.click(screen.getByRole("button", { name: "Keep my schedule" }));
    await waitFor(() => expect(respondToCheckInAction).toHaveBeenCalledWith("ci-2", "KEEP"));
    unmount();
    vi.mocked(respondToCheckInAction).mockClear();
    renderWithIntl(<CheckInCard checkIn={stuck} coachStyle="STRICT" />);
    fireEvent.click(screen.getByRole("button", { name: "Dismiss" }));
    await waitFor(() => expect(respondToCheckInAction).toHaveBeenCalledWith("ci-2", "KEEP"));
    expect(toast.success).not.toHaveBeenCalled();
  });

  it("toasts the action's message when the check-in is gone", async () => {
    vi.mocked(respondToCheckInAction).mockResolvedValue({
      success: false,
      message: "This suggestion is no longer available.",
    });
    renderWithIntl(<CheckInCard checkIn={stuck} coachStyle="STRICT" />);
    fireEvent.click(screen.getByRole("button", { name: "Keep my schedule" }));
    await waitFor(() =>
      expect(toast.error).toHaveBeenCalledWith("This suggestion is no longer available."),
    );
    expect(mockRefresh).toHaveBeenCalled();
  });
});
