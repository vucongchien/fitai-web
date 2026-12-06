import { create } from "@bufbuild/protobuf";
import { fireEvent, render, screen, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { fetchAdminUsers } from "@/features/admin/api/admin-user-service";
import {
  fetchAdminUserPersonalRecords,
  fetchAdminUserWorkoutHistory,
} from "@/features/admin/api/admin-user-training-service";
import {
  fetchAdminWorkoutCoinLedger,
  fetchAdminWorkoutCoinTransaction,
} from "@/features/admin/api/admin-workout-coins-service";
import type { AdminUser } from "@/features/admin/domain/admin-types";
import { AccountManagementView } from "@/features/admin/ui/account-management-view";
import { AdminQueryProvider } from "@/features/admin/ui/admin-query-provider";
import { MemberDetailView } from "@/features/admin/ui/member-detail-view";
import {
  PersonalRecordSchema,
  WorkoutSessionSummarySchema,
} from "@/shared/api/gen/contracts/core/workout_execution/v1/message/workout_execution_messages_pb";

import { IntlTestProvider } from "../support/intl";

vi.mock("next/navigation", async () => {
  const { useSyncExternalStore } = await import("react");
  const subscribe = (callback: () => void) => {
    window.addEventListener("popstate", callback);
    return () => window.removeEventListener("popstate", callback);
  };
  return {
    useRouter: () => ({ push: vi.fn() }),
    useSearchParams: () =>
      new URLSearchParams(useSyncExternalStore(subscribe, () => location.search)),
  };
});

vi.mock("@/features/admin/api/admin-user-service", () => ({
  fetchAdminUsers: vi.fn(),
  toggleUserStatus: vi.fn(),
}));
vi.mock("@/features/admin/api/admin-user-training-service", () => ({
  fetchAdminUserPersonalRecords: vi.fn(),
  fetchAdminUserWorkoutHistory: vi.fn(),
}));
vi.mock("@/features/admin/api/admin-workout-coins-service", () => ({
  fetchAdminWorkoutCoinLedger: vi.fn(),
  fetchAdminWorkoutCoinTransaction: vi.fn(),
}));
vi.mock("@/features/admin/ui/user-wallet-panel", () => ({
  UserWalletPanel: () => <p>Existing wallet</p>,
}));

function member(userId: string, displayName: string): AdminUser {
  const date = "2026-01-01T00:00:00Z";
  return {
    userId,
    displayName,
    email: `${userId}@example.test`,
    role: "user",
    status: "active",
    provider: "email",
    createdAt: date,
    updatedAt: date,
    lastActiveAt: date,
  };
}

function renderMembers() {
  render(
    <IntlTestProvider>
      <AdminQueryProvider>
        <AccountManagementView
          accountRole="user"
          title="Members"
          description="Manage members"
          badgeLabel="Users"
          infoColumnHeader="Member"
          emptyTitle="No members"
          emptyDescription="Try a different search"
        />
      </AdminQueryProvider>
    </IntlTestProvider>,
  );
}

function renderDetail(user: AdminUser, path = `/admin/users/${user.userId}`) {
  window.history.replaceState(null, "", path);
  return render(
    <IntlTestProvider>
      <AdminQueryProvider>
        <MemberDetailView key={user.userId} user={user} />
      </AdminQueryProvider>
    </IntlTestProvider>,
  );
}

function openTab(name: string) {
  fireEvent.click(screen.getByRole("tab", { name }));
  fireEvent.popState(window);
}

beforeEach(() => {
  vi.resetAllMocks();
  vi.mocked(fetchAdminWorkoutCoinLedger).mockResolvedValue({ credits: [], nextCursor: undefined });
  vi.mocked(fetchAdminUsers).mockResolvedValue({
    items: [member("member-a", "Member A"), member("member-b", "Member B")],
    totalCount: 2,
    nextCursor: null,
  });
});

describe("admin user training tabs", () => {
  it("shows earned FitCoins inline and opens the exact older ledger transaction in the wallet tab", async () => {
    vi.mocked(fetchAdminUserWorkoutHistory).mockResolvedValue({
      sessions: ["workout-1", "workout-2"].map((sessionId) =>
        create(WorkoutSessionSummarySchema, { sessionId }),
      ),
      nextOffset: undefined,
    });
    vi.mocked(fetchAdminWorkoutCoinLedger).mockResolvedValue({
      credits: [
        { transaction: { id: "credit-1", amount: 20n, referenceId: "workout-1" }, cursor: "older" },
      ],
      nextCursor: undefined,
    });
    vi.mocked(fetchAdminWorkoutCoinTransaction).mockResolvedValue({
      id: "credit-1",
      referenceId: "workout-1",
      amount: 20n,
      balanceAfter: 120n,
      createdAt: undefined,
    });

    renderDetail(member("member-a", "Member A"), "/admin/users/member-a?q=Member&tab=history");
    const creditLink = await screen.findByRole("link", { name: "+20 FC" });
    expect(creditLink).toHaveAttribute(
      "href",
      "/admin/users/member-a?q=Member&tab=wallet&transaction=credit-1&ledgerCursor=older",
    );
    expect(screen.getByText("Chưa thấy giao dịch")).toBeInTheDocument();
    expect(screen.queryByText("0 FC")).not.toBeInTheDocument();

    window.history.pushState(null, "", creditLink.getAttribute("href"));
    fireEvent.popState(window);
    expect(await screen.findByText("credit-1")).toBeInTheDocument();
    expect(screen.getByText("120 FC")).toBeInTheDocument();
    expect(fetchAdminWorkoutCoinTransaction).toHaveBeenCalledWith("member-a", "credit-1", "older");
  });

  it("distinguishes a partial ledger from a failed request while keeping the workout rows visible", async () => {
    vi.mocked(fetchAdminUserWorkoutHistory).mockResolvedValue({
      sessions: [create(WorkoutSessionSummarySchema, { sessionId: "workout-1" })],
      nextOffset: undefined,
    });
    vi.mocked(fetchAdminWorkoutCoinLedger)
      .mockResolvedValueOnce({ credits: [], nextCursor: "older" })
      .mockRejectedValueOnce(new Error("Unavailable"));

    renderDetail(member("member-a", "Member A"), "/admin/users/member-a?tab=history");
    expect(await screen.findByText("Chưa thấy trong phần đã tải")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Load older FitCoins transactions" }));
    expect(await screen.findByText("Lỗi tải ví")).toBeInTheDocument();
    expect(screen.getByText("workout-1")).toBeInTheDocument();
  });
  it("links to the selected member and carries the list filters", async () => {
    window.history.replaceState(null, "", "/admin/users?q=Member&status=active&hideBots=1");
    renderMembers();
    expect(await screen.findByRole("link", { name: "Member B", exact: true })).toHaveAttribute(
      "href",
      "/admin/users/member-b?q=Member&status=active&hideBots=1",
    );
  });

  it("loads history on activation, retains rows after a paging error, and retries the same page", async () => {
    vi.mocked(fetchAdminUserWorkoutHistory)
      .mockResolvedValueOnce({
        sessions: [create(WorkoutSessionSummarySchema, { sessionId: "workout-1", totalSets: 4 })],
        nextOffset: 20,
      })
      .mockRejectedValueOnce(new Error("Unavailable"))
      .mockResolvedValueOnce({
        sessions: [create(WorkoutSessionSummarySchema, { sessionId: "workout-21" })],
        nextOffset: undefined,
      });
    const clipboard = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, "clipboard", {
      configurable: true,
      value: { writeText: clipboard },
    });

    renderDetail(member("member-a", "Member A"));
    expect(screen.getByRole("tab", { name: "Tài khoản", selected: true })).toBeInTheDocument();
    const historyTab = screen.getByRole("tab", { name: "Lịch sử tập" });
    fireEvent.keyDown(screen.getByRole("tab", { name: "Tài khoản" }), { key: "ArrowRight" });
    expect(historyTab).toHaveFocus();
    expect(fetchAdminUserWorkoutHistory).not.toHaveBeenCalled();

    openTab("Lịch sử tập");
    expect(location.search).toBe("?tab=history");
    expect(await screen.findByText("workout-1")).toBeInTheDocument();
    const panel = screen.getByRole("tabpanel");
    expect(within(panel).getAllByRole("cell")[3]).toHaveTextContent("—");
    fireEvent.click(within(panel).getByRole("button", { name: "Copy Session ID" }));
    expect(clipboard).toHaveBeenCalledWith("workout-1");

    fireEvent.click(screen.getByRole("button", { name: "Xem thêm" }));
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Không tải được các buổi tập tiếp theo",
    );
    expect(screen.getByText("workout-1")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Retry" }));
    expect(await screen.findByText("workout-21")).toBeInTheDocument();
    expect(fetchAdminUserWorkoutHistory).toHaveBeenNthCalledWith(3, "member-a", 20);
  });

  it("opens a bookmarked tab, keeps list filters, and reads records only for the current user", async () => {
    vi.mocked(fetchAdminUserPersonalRecords)
      .mockResolvedValueOnce([
        {
          record: create(PersonalRecordSchema, {
            exerciseId: "squat",
            weight: 40,
            reps: 5,
            oneRepMax: 46,
          }),
          exerciseName: "Squat",
          achievedAt: null,
        },
      ])
      .mockResolvedValueOnce([]);

    const first = renderDetail(
      member("member-a", "Member A"),
      "/admin/users/member-a?q=Active&tab=records",
    );
    expect(screen.getByRole("tab", { name: "Kỷ lục", selected: true })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Users list" })).toHaveAttribute(
      "href",
      "/admin/users?q=Active",
    );
    expect(await screen.findByText("Squat")).toBeInTheDocument();
    expect(screen.getByText("—")).toBeInTheDocument();
    first.unmount();
    renderDetail(member("member-b", "Member B"));

    expect(screen.getByRole("tab", { name: "Tài khoản", selected: true })).toBeInTheDocument();
    expect(screen.queryByText("Squat")).not.toBeInTheDocument();
    expect(fetchAdminUserPersonalRecords).toHaveBeenCalledTimes(1);
    openTab("Kỷ lục");
    expect(await screen.findByText("No personal records yet.")).toBeInTheDocument();
    expect(fetchAdminUserPersonalRecords).toHaveBeenLastCalledWith("member-b");
  });
});
