"use server";

import { Code, ConnectError, createClient } from "@connectrpc/connect";

import type {
  AdminUser,
  AdminUserRole,
  AdminUserStatus,
  PaginatedResponse,
  UserAdminFilters,
} from "@/features/admin/domain/admin-types";
import type { UserInfo } from "@/shared/api/gen/contracts/generic/auth/v1/message/auth_messages_pb";
import { AuthService } from "@/shared/api/gen/contracts/generic/auth/v1/service/auth_service_pb";
import { createServerTransport } from "@/shared/api/server/transport";
import { getAuthenticatedSession, isAdminRole } from "@/shared/auth/session";

export interface FetchUsersParams {
  cursor?: string | null;
  limit?: number;
  filters?: Partial<UserAdminFilters>;
}

export async function fetchAdminMemberCounts() {
  const accessToken = await requireAdminAccessToken();
  const client = createClient(AuthService, createServerTransport(accessToken));
  const params = { role: "user", page: 1, pageSize: 1 };
  const [all, locked] = await Promise.all([
    client.listUsers(params),
    client.listUsers({ ...params, status: "locked" }),
  ]);
  return { total: all.total, locked: locked.total };
}

function toAdminUser(user: UserInfo): AdminUser {
  const rawRole = (user.role || "").toLowerCase();
  const role: AdminUserRole =
    rawRole === "admin" ? "admin" : rawRole === "brand" ? "brand" : "user";
  const email = user.identifier || "";
  const now = new Date().toISOString();
  const createdAt = user.createdAt || now;

  return {
    userId: user.id,
    email,
    displayName: user.fullName || (email.includes("@") ? email.split("@")[0] : email) || "User",
    role,
    status: user.status === "locked" ? "banned" : "active",
    provider: (user.identityType as AdminUser["provider"]) || "email",
    isBot: email.endsWith("@fitai.bot"),
    createdAt,
    updatedAt: user.updatedAt || now,
    lastActiveAt: user.updatedAt || createdAt,
  };
}

async function requireAdminAccessToken() {
  const { accessToken, role } = await getAuthenticatedSession();
  if (!accessToken) {
    throw new ConnectError("Authentication required", Code.Unauthenticated);
  }
  if (!isAdminRole(role)) {
    throw new ConnectError("Administrator access required", Code.PermissionDenied);
  }
  return accessToken;
}

export async function fetchAdminMemberById(userId: string): Promise<AdminUser | null> {
  const accessToken = await requireAdminAccessToken();
  if (typeof userId !== "string" || !userId.trim()) {
    return null;
  }

  const client = createClient(AuthService, createServerTransport(accessToken));
  const params = { role: "user", pageSize: 100 };
  const matchesId = (user: UserInfo) => user.id === userId;
  const search = await client.listUsers({ ...params, page: 1, search: userId });
  const searchedMember = search.items.find(matchesId);
  if (searchedMember) {
    return toAdminUser(searchedMember);
  }

  // Some deployments support search only by name or identifier.
  for (let page = 1, checked = 0; ; page += 1) {
    const result = await client.listUsers({ ...params, page, search: "" });
    const member = result.items.find(matchesId);
    if (member) {
      return toAdminUser(member);
    }
    checked += result.items.length;
    if (result.items.length === 0 || checked >= result.total) {
      return null;
    }
  }
}

export async function fetchAdminUsers({
  cursor = null,
  limit = 10,
  filters,
}: FetchUsersParams): Promise<PaginatedResponse<AdminUser>> {
  if (!process.env.FITAI_RPC_URL) {
    return {
      items: [],
      nextCursor: null,
      totalCount: 0,
    };
  }

  try {
    const { accessToken } = await getAuthenticatedSession();
    const client = createClient(AuthService, createServerTransport(accessToken));

    const page = cursor ? Math.max(1, parseInt(cursor, 10)) : 1;
    const res = await client.listUsers({
      page,
      pageSize: limit,
      search: filters?.q || "",
      role: filters?.role && filters.role !== "all" ? filters.role : "",
      status:
        filters?.status && filters.status !== "all"
          ? filters.status === "banned"
            ? "locked"
            : filters.status
          : "",
    });

    const items = res.items.map(toAdminUser);

    const displayItems = filters?.hideBots ? items.filter((u) => !u.isBot) : items;
    const totalCount = res.total || items.length;
    const hasMore = page * limit < totalCount;
    const nextCursor = hasMore ? String(page + 1) : null;

    return {
      items: displayItems,
      nextCursor,
      totalCount,
    };
  } catch (error) {
    console.warn("[fetchAdminUsers] RPC failed:", error);
    return {
      items: [],
      nextCursor: null,
      totalCount: 0,
    };
  }
}

export async function toggleUserStatus(
  userId: string,
  currentStatus?: AdminUserStatus,
): Promise<AdminUser> {
  if (!process.env.FITAI_RPC_URL) {
    throw new Error("[toggleUserStatus] FITAI_RPC_URL not configured or RPC failed.");
  }

  const { accessToken } = await getAuthenticatedSession();
  const client = createClient(AuthService, createServerTransport(accessToken));

  const shouldLock = currentStatus !== "banned";
  if (shouldLock) {
    await client.lockUser({
      userId,
      reason: "Account locked by administrator",
    });
  } else {
    await client.unlockUser({
      userId,
    });
  }

  return {
    userId,
    email: "",
    displayName: "",
    role: "user",
    status: shouldLock ? "banned" : "active",
    provider: "email",
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    lastActiveAt: new Date().toISOString(),
  };
}

export async function resetUserStore(): Promise<void> {
  // Deprecated: In-memory store removed in favor of direct ConnectRPC.
}
