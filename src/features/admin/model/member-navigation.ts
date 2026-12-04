import type { UserAdminFilters } from "@/features/admin/domain/admin-types";

export interface MemberCoinSelection {
  transactionId: string;
  cursor: string;
}

export function readMemberFilters(searchParams: Pick<URLSearchParams, "get">): UserAdminFilters {
  const status = searchParams.get("status");
  return {
    q: searchParams.get("q") ?? "",
    status: status === "active" || status === "banned" ? status : "all",
    role: "user",
    hideBots: searchParams.get("hideBots") === "1",
  };
}

export function memberHref(
  filters: UserAdminFilters,
  userId?: string,
  tab?: string,
  coin?: MemberCoinSelection,
) {
  const query = new URLSearchParams();
  if (filters.q) query.set("q", filters.q);
  if (filters.status !== "all") query.set("status", filters.status);
  if (filters.hideBots) query.set("hideBots", "1");
  if (tab && tab !== "account") query.set("tab", tab);
  if (tab === "wallet" && coin) {
    query.set("transaction", coin.transactionId);
    if (coin.cursor) query.set("ledgerCursor", coin.cursor);
  }

  const path = userId ? `/admin/users/${encodeURIComponent(userId)}` : "/admin/users";
  return query.size ? `${path}?${query}` : path;
}
