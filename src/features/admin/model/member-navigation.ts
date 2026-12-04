import type { UserAdminFilters } from "@/features/admin/domain/admin-types";

export function readMemberFilters(searchParams: Pick<URLSearchParams, "get">): UserAdminFilters {
  const status = searchParams.get("status");
  return {
    q: searchParams.get("q") ?? "",
    status: status === "active" || status === "banned" ? status : "all",
    role: "user",
    hideBots: searchParams.get("hideBots") === "1",
  };
}

export function memberHref(filters: UserAdminFilters, userId?: string, tab?: string) {
  const query = new URLSearchParams();
  if (filters.q) query.set("q", filters.q);
  if (filters.status !== "all") query.set("status", filters.status);
  if (filters.hideBots) query.set("hideBots", "1");
  if (tab && tab !== "account") query.set("tab", tab);

  const path = userId ? `/admin/users/${encodeURIComponent(userId)}` : "/admin/users";
  return query.size ? `${path}?${query}` : path;
}
