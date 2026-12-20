import { create } from "@bufbuild/protobuf";
import type { Client, Transport } from "@connectrpc/connect";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import {
  ListUsersResponseSchema,
  LockUserResponseSchema,
  UnlockUserResponseSchema,
} from "@/shared/api/gen/contracts/generic/auth/v1/message/auth_messages_pb";
import type { AuthService } from "@/shared/api/gen/contracts/generic/auth/v1/service/auth_service_pb";

type AuthClient = Client<typeof AuthService>;

const mockListUsers = vi.fn<AuthClient["listUsers"]>();
const mockLockUser = vi.fn<AuthClient["lockUser"]>();
const mockUnlockUser = vi.fn<AuthClient["unlockUser"]>();

vi.mock("@connectrpc/connect", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@connectrpc/connect")>()),
  createClient: (_service: unknown, _transport: unknown) => ({
    listUsers: mockListUsers,
    lockUser: mockLockUser,
    unlockUser: mockUnlockUser,
  }),
}));

vi.mock("@/shared/api/server/transport", () => ({
  createServerTransport: vi.fn<() => Transport>(() => ({}) as Transport),
}));

vi.mock("@/shared/auth/session", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/shared/auth/session")>()),
  getAuthenticatedSession: vi.fn(async () => ({
    accessToken: "test-admin-token",
    userId: "usr-admin",
    role: "admin",
  })),
}));

describe("admin User Service (ConnectRPC Aligned)", () => {
  beforeEach(() => {
    vi.resetModules();
    vi.stubEnv("FITAI_RPC_URL", "http://backend:8080");
    mockListUsers.mockReset();
    mockLockUser.mockReset();
    mockUnlockUser.mockReset();
  });

  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("loads exact member totals and preserves count errors for the overview", async () => {
    const { fetchAdminMemberCounts } = await import("@/features/admin/api/admin-user-service");
    mockListUsers
      .mockResolvedValueOnce(create(ListUsersResponseSchema, { total: 84 }))
      .mockResolvedValueOnce(create(ListUsersResponseSchema, { total: 3 }));
    await expect(fetchAdminMemberCounts()).resolves.toStrictEqual({ total: 84, locked: 3 });
    expect(mockListUsers.mock.calls.map(([request]) => request)).toMatchObject([
      { role: "user", page: 1, pageSize: 1 },
      { role: "user", page: 1, pageSize: 1, status: "locked" },
    ]);
    mockListUsers.mockRejectedValueOnce(new Error("unavailable"));
    await expect(fetchAdminMemberCounts()).rejects.toThrow("unavailable");
  });

  it("finds the exact member on a later page when search does not index user IDs", async () => {
    mockListUsers
      .mockResolvedValueOnce(
        create(ListUsersResponseSchema, { items: [{ id: "similar-id" }], total: 1 }),
      )
      .mockResolvedValueOnce(
        create(ListUsersResponseSchema, { items: [{ id: "other-member" }], total: 2 }),
      )
      .mockResolvedValueOnce(
        create(ListUsersResponseSchema, {
          items: [
            {
              id: "member-2",
              fullName: "Correct member",
              identifier: "correct@example.test",
              status: "locked",
            },
          ],
          total: 2,
        }),
      );

    const { fetchAdminMemberById } = await import("@/features/admin/api/admin-user-service");
    await expect(fetchAdminMemberById("member-2")).resolves.toMatchObject({
      userId: "member-2",
      displayName: "Correct member",
      status: "banned",
    });
    expect(mockListUsers.mock.calls.map(([request]) => request)).toMatchObject([
      { page: 1, role: "user", search: "member-2" },
      { page: 1, role: "user", search: "" },
      { page: 2, role: "user", search: "" },
    ]);
  });

  it("returns null for an unknown ID even when search returns another member", async () => {
    mockListUsers.mockResolvedValue(
      create(ListUsersResponseSchema, { items: [{ id: "other" }], total: 1 }),
    );
    const { fetchAdminMemberById } = await import("@/features/admin/api/admin-user-service");
    await expect(fetchAdminMemberById("unknown-id")).resolves.toBeNull();
  });

  it("should return paginated users using ConnectRPC AuthService.listUsers", async () => {
    mockListUsers.mockResolvedValue(
      create(ListUsersResponseSchema, {
        items: [
          {
            id: "usr-1",
            fullName: "Nike Brand",
            identifier: "alex@fitai.com",
            role: "brand",
            status: "active",
            identityType: "email",
          },
          {
            id: "usr-2",
            fullName: "Minh Member",
            identifier: "minh@gmail.com",
            role: "user",
            status: "locked",
            identityType: "google",
          },
        ],
        total: 15,
        page: 1,
        pageSize: 2,
      }),
    );

    const { fetchAdminUsers } = await import("@/features/admin/api/admin-user-service");
    const res = await fetchAdminUsers({ limit: 2 });

    expect(mockListUsers).toHaveBeenCalledWith({
      page: 1,
      pageSize: 2,
      search: "",
      role: "",
      status: "",
    });
    expect(res.items).toHaveLength(2);
    expect(res.items[0].displayName).toBe("Nike Brand");
    expect(res.items[0].status).toBe("active");
    expect(res.items[1].status).toBe("banned");
    expect(res.totalCount).toBe(15);
    expect(res.nextCursor).toBe("2");
  });

  it("should pass search query and filters to RPC", async () => {
    mockListUsers.mockResolvedValue(
      create(ListUsersResponseSchema, {
        items: [],
        total: 0,
        page: 1,
        pageSize: 10,
      }),
    );

    const { fetchAdminUsers } = await import("@/features/admin/api/admin-user-service");
    await fetchAdminUsers({
      filters: { q: "nike", role: "brand", status: "banned" },
    });

    expect(mockListUsers).toHaveBeenCalledWith({
      page: 1,
      pageSize: 10,
      search: "nike",
      role: "brand",
      status: "locked",
    });
  });

  it("should call lockUser when current status is active", async () => {
    mockLockUser.mockResolvedValue(
      create(LockUserResponseSchema, {
        success: true,
        message: "User locked",
      }),
    );

    const { toggleUserStatus } = await import("@/features/admin/api/admin-user-service");
    const updated = await toggleUserStatus("usr-1", "active");

    expect(mockLockUser).toHaveBeenCalledWith({
      userId: "usr-1",
      reason: "Account locked by administrator",
    });
    expect(updated).toEqual({ userId: "usr-1", status: "banned" });
  });

  it("should call unlockUser when current status is banned", async () => {
    mockUnlockUser.mockResolvedValue(
      create(UnlockUserResponseSchema, {
        success: true,
        message: "User unlocked",
      }),
    );

    const { toggleUserStatus } = await import("@/features/admin/api/admin-user-service");
    const updated = await toggleUserStatus("usr-2", "banned");

    expect(mockUnlockUser).toHaveBeenCalledWith({
      userId: "usr-2",
    });
    expect(updated.status).toBe("active");
  });

  it("should filter out bot accounts when hideBots is true", async () => {
    mockListUsers.mockResolvedValue(
      create(ListUsersResponseSchema, {
        items: [
          {
            id: "bot-1",
            fullName: "AI Bot One",
            identifier: "bot.one@fitai.bot",
            role: "user",
            status: "active",
            identityType: "email",
          },
          {
            id: "usr-real",
            fullName: "Real User",
            identifier: "real@gmail.com",
            role: "user",
            status: "active",
            identityType: "email",
          },
        ],
        total: 2,
        page: 1,
        pageSize: 10,
      }),
    );

    const { fetchAdminUsers } = await import("@/features/admin/api/admin-user-service");
    const res = await fetchAdminUsers({
      filters: { hideBots: true },
    });

    expect(res.items).toHaveLength(1);
    expect(res.items[0].displayName).toBe("Real User");
    expect(res.items[0].isBot).toBe(false);
  });

  it("should throw error when FITAI_RPC_URL is missing for toggleUserStatus", async () => {
    vi.stubEnv("FITAI_RPC_URL", "");

    const { toggleUserStatus } = await import("@/features/admin/api/admin-user-service");
    await expect(toggleUserStatus("usr-1", "active")).rejects.toThrow(
      "FITAI_RPC_URL not configured",
    );
  });
});
