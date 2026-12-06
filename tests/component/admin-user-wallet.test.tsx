import { fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import {
  fetchUserTransactions,
  fetchUserWallet,
} from "@/features/admin/api/admin-gamification-service";
import { AdminQueryProvider } from "@/features/admin/ui/admin-query-provider";
import { UserWalletPanel } from "@/features/admin/ui/user-wallet-panel";

import { IntlTestProvider } from "../support/intl";

vi.mock("@/features/admin/api/admin-gamification-service", () => ({
  fetchUserWallet: vi.fn(),
  fetchUserTransactions: vi.fn(),
  adminAdjustUserCoins: vi.fn(),
}));

const userId = "member-a";
const emptyLedger = { entries: [] };

function wallet(balance: number) {
  return { userId, balance, updatedAt: "2026-12-04T09:00:00Z" };
}

function renderWallet() {
  render(
    <IntlTestProvider>
      <AdminQueryProvider>
        <UserWalletPanel userId={userId} />
      </AdminQueryProvider>
    </IntlTestProvider>,
  );
}

describe("admin wallet read errors", () => {
  beforeEach(() => {
    vi.resetAllMocks();
  });

  it("shows a balance retry and renders zero only after a successful wallet response", async () => {
    vi.mocked(fetchUserWallet).mockResolvedValueOnce(null).mockResolvedValueOnce(wallet(0));
    vi.mocked(fetchUserTransactions).mockResolvedValue(emptyLedger);
    renderWallet();

    const retry = await screen.findByRole("button", { name: "Thử lại số dư FitCoins" });
    expect(screen.queryByText("0", { exact: true })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Điều chỉnh" })).not.toBeInTheDocument();
    expect(await screen.findByText("No transactions yet")).toBeInTheDocument();
    fireEvent.click(retry);

    expect(await screen.findByText("0", { exact: true })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Điều chỉnh" })).toBeEnabled();
    expect(fetchUserTransactions).toHaveBeenCalledTimes(1);
  });

  it("shows a ledger retry without hiding a valid balance or claiming there are zero records", async () => {
    vi.mocked(fetchUserWallet).mockResolvedValue(wallet(145));
    vi.mocked(fetchUserTransactions).mockResolvedValueOnce(null).mockResolvedValueOnce(emptyLedger);
    renderWallet();

    const retry = await screen.findByRole("button", { name: "Thử lại lịch sử giao dịch FitCoins" });
    expect(await screen.findByText("145", { exact: true })).toBeInTheDocument();
    expect(screen.queryByText("No transactions yet")).not.toBeInTheDocument();
    expect(screen.queryByText("0 records")).not.toBeInTheDocument();
    fireEvent.click(retry);

    expect(await screen.findByText("No transactions yet")).toBeInTheDocument();
    expect(screen.getByText("0 records")).toBeInTheDocument();
    expect(fetchUserWallet).toHaveBeenCalledTimes(1);
  });

  it("shows the error instead of a stale balance when refresh fails", async () => {
    vi.mocked(fetchUserWallet).mockResolvedValueOnce(wallet(250)).mockResolvedValueOnce(null);
    vi.mocked(fetchUserTransactions).mockResolvedValue(emptyLedger);
    renderWallet();

    expect(await screen.findByText("250", { exact: true })).toBeInTheDocument();
    await screen.findByText("No transactions yet");
    fireEvent.click(screen.getByRole("button", { name: "Refresh balance and ledger" }));

    expect(await screen.findByText("Không tải được số dư FitCoins.")).toBeInTheDocument();
    expect(screen.queryByText("250", { exact: true })).not.toBeInTheDocument();
    expect(screen.queryByText("0", { exact: true })).not.toBeInTheDocument();
  });
});
