import { fireEvent, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { HomeStreakRepair } from "@/features/gamification/ui/home-streak-repair";

import { renderWithIntl } from "../support/intl";

const refreshMock = vi.fn();
const repairStreakActionMock = vi.fn();

vi.mock("next/navigation", () => ({
  useRouter: () => ({ refresh: refreshMock }),
}));

vi.mock("@/features/gamification/server/repair-streak", () => ({
  repairStreakAction: (...args: unknown[]) => repairStreakActionMock(...args),
}));

describe("HomeStreakRepair", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    window.sessionStorage.clear();

    // jsdom does not implement HTMLDialogElement.showModal/close natively.
    HTMLDialogElement.prototype.showModal = vi.fn(function (this: HTMLDialogElement) {
      this.setAttribute("open", "");
    });
    HTMLDialogElement.prototype.close = vi.fn(function (this: HTMLDialogElement) {
      this.removeAttribute("open");
      this.dispatchEvent(new Event("close"));
    });
  });

  it("does not offer to spend coins when the wallet is unavailable", () => {
    renderWithIntl(
      <HomeStreakRepair
        usePortal={false}
        initialGamification={{
          streakDays: 0,
          isActiveToday: false,
          coins: null,
          streakRepair: {
            canRepair: true,
            missedDays: 1,
            repairableStreak: 14,
            repairCost: 30,
            lastActiveDate: "2026-12-04",
          },
        }}
      />,
    );
    expect(screen.getByTitle("0 days streak")).toBeInTheDocument();
    expect(screen.queryByTitle(/FitCoins/)).toBeNull();
    expect(HTMLDialogElement.prototype.showModal).not.toHaveBeenCalled();
  });
  it("auto-opens modal on a broken streak, repairs immediately, and updates chips", async () => {
    repairStreakActionMock.mockResolvedValueOnce({
      ok: true,
      streakDays: 14,
      isActiveToday: false,
      coins: 70,
      lastActiveDate: "2026-12-05",
      transactionId: "tx-1",
    });

    renderWithIntl(
      <HomeStreakRepair
        initialGamification={{
          streakDays: 0,
          isActiveToday: false,
          coins: 100,
          streakRepair: {
            canRepair: true,
            missedDays: 1,
            repairableStreak: 14,
            repairCost: 30,
            lastActiveDate: "2026-12-04",
          },
        }}
        usePortal={false}
      />,
    );

    expect(HTMLDialogElement.prototype.showModal).toHaveBeenCalledTimes(1);
    expect(screen.getByTitle("0 days streak")).toBeDefined();
    expect(screen.getByTitle("100 FitCoins")).toBeDefined();

    fireEvent.click(screen.getByRole("button", { name: /Restore now \(30 FitCoins\)/i }));

    await waitFor(() => {
      expect(repairStreakActionMock).toHaveBeenCalledTimes(1);
      expect(screen.getByTitle("14 days streak")).toBeDefined();
      expect(screen.getByTitle("70 FitCoins")).toBeDefined();
    });

    expect(screen.getByRole("status").textContent).toContain("14");
    expect(refreshMock).toHaveBeenCalledTimes(1);
  });

  it("disables restore and shows shortfall when balance is below 2-day 60 FitCoins cost", () => {
    renderWithIntl(
      <HomeStreakRepair
        initialGamification={{
          streakDays: 0,
          isActiveToday: false,
          coins: 50,
          streakRepair: {
            canRepair: true,
            missedDays: 2,
            repairableStreak: 9,
            repairCost: 60,
            lastActiveDate: "2026-12-03",
          },
        }}
        usePortal={false}
      />,
    );

    const confirmButton = screen.getByRole("button", {
      name: /Restore now \(60 FitCoins\)/i,
    }) as HTMLButtonElement;
    expect(confirmButton.disabled).toBe(true);
    expect(screen.getAllByText(/10 more FitCoins/i).length).toBeGreaterThan(0);
  });

  it("reuses the exact same idempotencyKey when retrying after a transient failure", async () => {
    repairStreakActionMock.mockResolvedValueOnce({ ok: false, code: "UNKNOWN" });
    repairStreakActionMock.mockResolvedValueOnce({
      ok: true,
      streakDays: 9,
      isActiveToday: false,
      coins: 40,
      lastActiveDate: "2026-12-05",
      transactionId: "tx-retry",
    });

    renderWithIntl(
      <HomeStreakRepair
        initialGamification={{
          streakDays: 0,
          isActiveToday: false,
          coins: 100,
          streakRepair: {
            canRepair: true,
            missedDays: 2,
            repairableStreak: 9,
            repairCost: 60,
            lastActiveDate: "2026-12-03",
          },
        }}
        usePortal={false}
      />,
    );

    const button = screen.getByRole("button", { name: /Restore now \(60 FitCoins\)/i });
    fireEvent.click(button);

    await waitFor(() => {
      expect(screen.getByRole("alert")).toBeDefined();
    });

    fireEvent.click(button);

    await waitFor(() => {
      expect(repairStreakActionMock).toHaveBeenCalledTimes(2);
    });

    expect(repairStreakActionMock.mock.calls[0]?.[0]).toBe(
      repairStreakActionMock.mock.calls[1]?.[0],
    );
  });

  it("remembers dismissal in sessionStorage while keeping the inline fallback banner", () => {
    const props = {
      initialGamification: {
        streakDays: 0,
        isActiveToday: false,
        coins: 100,
        streakRepair: {
          canRepair: true,
          missedDays: 1,
          repairableStreak: 5,
          repairCost: 30,
          lastActiveDate: "2026-12-04",
        },
      },
      usePortal: false,
    };

    const { unmount } = renderWithIntl(<HomeStreakRepair {...props} />);
    expect(HTMLDialogElement.prototype.showModal).toHaveBeenCalledTimes(1);

    fireEvent.click(screen.getByRole("button", { name: /Maybe later/i }));
    expect(screen.getByRole("button", { name: /Restore \(30\)/i })).toBeDefined();

    unmount();
    vi.clearAllMocks();

    renderWithIntl(<HomeStreakRepair {...props} />);
    expect(HTMLDialogElement.prototype.showModal).not.toHaveBeenCalled();
  });

  it("yields to fresh server props after repair so subsequent workout updates are never stale", async () => {
    repairStreakActionMock.mockResolvedValueOnce({
      ok: true,
      streakDays: 14,
      isActiveToday: false,
      coins: 70,
      lastActiveDate: "2026-12-05",
      transactionId: "tx-fresh",
    });

    const { rerender } = renderWithIntl(
      <HomeStreakRepair
        initialGamification={{
          streakDays: 0,
          isActiveToday: false,
          coins: 100,
          streakRepair: {
            canRepair: true,
            missedDays: 1,
            repairableStreak: 14,
            repairCost: 30,
            lastActiveDate: "2026-12-04",
          },
        }}
        usePortal={false}
      />,
    );

    fireEvent.click(screen.getByRole("button", { name: /Restore now \(30 FitCoins\)/i }));
    await waitFor(() => {
      expect(screen.getByTitle("14 days streak")).toBeDefined();
      expect(screen.getByTitle("70 FitCoins")).toBeDefined();
    });

    rerender(
      <HomeStreakRepair
        initialGamification={{
          streakDays: 15,
          isActiveToday: true,
          coins: 80,
        }}
        usePortal={false}
      />,
    );

    expect(screen.getByTitle("15 days streak")).toBeDefined();
    expect(screen.getByTitle("80 FitCoins")).toBeDefined();
    expect(screen.getByRole("status").textContent).toContain("14");
  });

  it("keeps a visible status notice when server reports NOT_REPAIRABLE", async () => {
    repairStreakActionMock.mockResolvedValueOnce({ ok: false, code: "NOT_REPAIRABLE" });

    renderWithIntl(
      <HomeStreakRepair
        initialGamification={{
          streakDays: 0,
          isActiveToday: false,
          coins: 100,
          streakRepair: {
            canRepair: true,
            missedDays: 1,
            repairableStreak: 10,
            repairCost: 30,
            lastActiveDate: "2026-12-04",
          },
        }}
        usePortal={false}
      />,
    );

    fireEvent.click(screen.getByRole("button", { name: /Restore now \(30 FitCoins\)/i }));

    await waitFor(() => {
      expect(screen.getByRole("status").textContent).toContain("no longer eligible");
    });

    expect(screen.queryByRole("button", { name: /Restore \(30\)/i })).toBeNull();
    expect(refreshMock).toHaveBeenCalledTimes(1);
  });
});
