// @vitest-environment node
import { create } from "@bufbuild/protobuf";
import { Code, ConnectError } from "@connectrpc/connect";
import { describe, expect, it, vi } from "vitest";

import { AuthSession, type TokenStore } from "../../apps/mobile/src/auth/auth-session";
import {
  LoginResponseSchema,
  RefreshTokenResponseSchema,
  LogoutResponseSchema,
} from "../../src/shared/api/gen/contracts/generic/auth/v1/message/auth_messages_pb";

function token(userId: string, expiresAt: number) {
  return `header.${btoa(JSON.stringify({ sub: userId, iat: (expiresAt - 60_000) / 1000, exp: expiresAt / 1000 }))}.signature`;
}

function setup() {
  const clock = { now: 1_800_000_000_000 };
  const saved: { token: string | null } = { token: "saved-refresh" };
  const store: TokenStore = {
    read: vi.fn(async () => saved.token),
    write: vi.fn(async (value: string) => {
      saved.token = value;
    }),
    remove: vi.fn(async () => {
      saved.token = null;
    }),
  };
  const api = {
    login: vi.fn(async () =>
      create(LoginResponseSchema, {
        accessToken: token("athlete-a", clock.now + 60_000),
        refreshToken: "login-refresh",
        userId: "athlete-a",
      }),
    ),
    refreshToken: vi.fn(async () =>
      create(RefreshTokenResponseSchema, {
        accessToken: token("athlete-a", clock.now + 60_000),
        refreshToken: "rotated-refresh",
      }),
    ),
    logout: vi.fn(async () => create(LogoutResponseSchema, { success: true })),
  };
  const clearCache = vi.fn();
  const clearLocalData = vi.fn(async (_userId: string) => undefined);
  const session = new AuthSession({
    api,
    store,
    now: () => clock.now,
    onSessionChange: clearCache,
    clearLocalData,
  });
  return { session, store, saved, api, clock, clearCache, clearLocalData };
}

describe("mobile auth session", () => {
  it("authenticates server logout using the captured account token", async () => {
    const { session, api, clock } = setup();
    await session.signIn("athlete@example.test", "example");
    await session.logOut();
    expect(api.logout).toHaveBeenCalledWith(
      { refreshToken: "login-refresh" },
      { headers: { authorization: `Bearer ${token("athlete-a", clock.now + 60_000)}` } },
    );
  });

  it("refreshes near-expiry credentials for revocation without saving the renewed tokens", async () => {
    const { session, api, clock, store, saved } = setup();
    await session.signIn("athlete@example.test", "example");
    clock.now += 31_000;
    await session.logOut();
    expect(api.refreshToken).toHaveBeenCalledWith({ refreshToken: "login-refresh" });
    expect(api.logout).toHaveBeenCalledWith(
      { refreshToken: "rotated-refresh" },
      { headers: { authorization: `Bearer ${token("athlete-a", clock.now + 60_000)}` } },
    );
    expect(store.write).toHaveBeenCalledTimes(1);
    expect(saved.token).toBeNull();
  });

  it("does not restore old credentials when revocation finishes after a new login", async () => {
    const { session, api, clock, saved } = setup();
    await session.signIn("athlete@example.test", "example");
    clock.now += 31_000;
    const remote =
      Promise.withResolvers<ReturnType<typeof create<typeof RefreshTokenResponseSchema>>>();
    api.refreshToken.mockImplementationOnce(() => remote.promise);
    const logout = session.logOut();
    await vi.waitFor(() => expect(saved.token).toBeNull());
    api.login.mockResolvedValueOnce(
      create(LoginResponseSchema, {
        accessToken: token("athlete-b", clock.now + 60_000),
        refreshToken: "refresh-b",
        userId: "athlete-b",
      }),
    );
    await session.signIn("other@example.test", "example");
    remote.resolve(
      create(RefreshTokenResponseSchema, {
        accessToken: token("athlete-a", clock.now + 60_000),
        refreshToken: "refresh-a",
      }),
    );
    await logout;
    expect(saved.token).toBe("refresh-b");
    expect(session.getSnapshot()).toMatchObject({ status: "signed-in", userId: "athlete-b" });
    expect(api.logout).toHaveBeenCalledWith(
      { refreshToken: "refresh-a" },
      { headers: { authorization: `Bearer ${token("athlete-a", clock.now + 60_000)}` } },
    );
  });

  it("coalesces repeated sign-out requests for the same generation", async () => {
    const { session, api } = setup();
    await session.signIn("athlete@example.test", "example");
    const first = session.logOut();
    expect(session.logOut()).toBe(first);
    await first;
    expect(api.logout).toHaveBeenCalledTimes(1);
  });

  it("keeps local logout complete when the server declines revocation", async () => {
    const { session, api, saved } = setup();
    await session.signIn("athlete@example.test", "example");
    api.logout.mockResolvedValueOnce(create(LogoutResponseSchema, { success: false }));
    await expect(session.logOut()).rejects.toThrow("did not confirm");
    expect(saved.token).toBeNull();
    expect(session.getSnapshot()).toMatchObject({
      status: "signed-out",
      error: expect.stringContaining("could not be revoked"),
    });
  });

  it("clears user drafts on logout and retries cleanup if storage fails", async () => {
    const { session, clearLocalData } = setup();
    await session.signIn("athlete@example.test", "example");
    clearLocalData.mockRejectedValueOnce(new Error("Draft database unavailable"));
    await expect(session.logOut()).rejects.toThrow("Draft database unavailable");
    expect(session.getSnapshot()).toMatchObject({ status: "error", retryAction: "logout" });
    expect(clearLocalData).toHaveBeenLastCalledWith("athlete-a");
    await session.retry();
    expect(clearLocalData).toHaveBeenCalledTimes(2);
    expect(session.getSnapshot().status).toBe("signed-out");
  });

  it("keeps drafts during lifecycle suspension", async () => {
    const { session, clearLocalData } = setup();
    await session.signIn("athlete@example.test", "example");
    session.suspend();
    await session.restore();
    expect(clearLocalData).not.toHaveBeenCalled();
  });

  it("uses the freshly issued token lifetime despite device clock skew", async () => {
    const { session, api, clock } = setup();
    const accessToken = token("athlete-a", clock.now + 60_000);
    clock.now += 365 * 24 * 60 * 60 * 1000;
    api.login.mockResolvedValueOnce(
      create(LoginResponseSchema, { accessToken, refreshToken: "refresh", userId: "athlete-a" }),
    );
    await session.signIn("athlete@example.test", "example");
    expect(await session.getAccessToken()).toBe(accessToken);
    expect(api.refreshToken).not.toHaveBeenCalled();
  });

  it("refreshes on demand after returning from background", async () => {
    const { session, api } = setup();
    await session.signIn("athlete@example.test", "example");
    session.requireFreshToken();
    await session.getAccessToken();
    expect(api.refreshToken).toHaveBeenCalledTimes(1);
  });
  it("uses the rotated refresh token even if SecureStore refuses every write", async () => {
    const { session, store, api } = setup();
    await session.signIn("athlete@example.com", "password");
    vi.mocked(store.write).mockRejectedValue(new Error("storage unavailable"));
    session.requireFreshToken();
    await expect(session.getAccessToken()).resolves.toBeTruthy();
    expect(store.write).toHaveBeenCalledTimes(4);
    session.requireFreshToken();
    await expect(session.getAccessToken()).resolves.toBeTruthy();
    expect(api.refreshToken).toHaveBeenLastCalledWith(
      { refreshToken: "rotated-refresh" },
      expect.anything(),
    );
  });

  it("restores and rotates a saved session", async () => {
    const { session, saved, api } = setup();
    await session.restore();
    expect(session.getSnapshot()).toMatchObject({ status: "signed-in", userId: "athlete-a" });
    expect(saved.token).toBe("rotated-refresh");
    expect(api.refreshToken).toHaveBeenCalledTimes(1);
  });

  it("shares one refresh between concurrent requests", async () => {
    const { session, api, clock } = setup();
    await session.signIn("athlete@example.test", "example");
    clock.now += 40_000;
    const refresh =
      Promise.withResolvers<ReturnType<typeof create<typeof RefreshTokenResponseSchema>>>();
    api.refreshToken.mockImplementationOnce(() => refresh.promise);
    const first = session.getAccessToken();
    const second = session.getAccessToken();
    expect(api.refreshToken).toHaveBeenCalledTimes(1);
    refresh.resolve(
      create(RefreshTokenResponseSchema, {
        accessToken: token("athlete-a", clock.now + 60_000),
        refreshToken: "new-refresh",
      }),
    );
    expect(await first).toBe(await second);
  });

  it("discards a restore response that arrives after logout", async () => {
    const { session, api, clock, saved } = setup();
    const refresh =
      Promise.withResolvers<ReturnType<typeof create<typeof RefreshTokenResponseSchema>>>();
    api.refreshToken.mockImplementationOnce(() => refresh.promise);
    const restoring = session.restore();
    await vi.waitFor(() => expect(api.refreshToken).toHaveBeenCalledTimes(1));
    await session.logOut();
    refresh.resolve(
      create(RefreshTokenResponseSchema, {
        accessToken: token("athlete-a", clock.now + 60_000),
        refreshToken: "late-refresh",
      }),
    );
    await restoring;
    expect(session.getSnapshot().status).toBe("signed-out");
    expect(saved.token).toBeNull();
  });

  it("serializes logout after an already running SecureStore write", async () => {
    const { session, store, saved } = setup();
    const writing = Promise.withResolvers<void>();
    vi.mocked(store.write).mockImplementationOnce(async (value) => {
      saved.token = value;
      await writing.promise;
    });
    const login = session.signIn("athlete@example.test", "example");
    const result = Promise.allSettled([login]);
    await vi.waitFor(() => expect(store.write).toHaveBeenCalledTimes(1));
    const logout = session.logOut();
    writing.resolve();
    await logout;
    expect((await result)[0].status).toBe("rejected");
    expect(saved.token).toBeNull();
    expect(session.getSnapshot().status).toBe("signed-out");
  });

  it("keeps a newer login when an old restore fails", async () => {
    const { session, api } = setup();
    const refresh =
      Promise.withResolvers<ReturnType<typeof create<typeof RefreshTokenResponseSchema>>>();
    api.refreshToken.mockImplementationOnce(() => refresh.promise);
    const restoring = session.restore();
    await vi.waitFor(() => expect(api.refreshToken).toHaveBeenCalledTimes(1));
    await session.signIn("athlete@example.test", "example");
    refresh.reject(new ConnectError("offline", Code.Unavailable));
    await restoring;
    expect(session.getSnapshot()).toMatchObject({ status: "signed-in", userId: "athlete-a" });
  });

  it("retains saved credentials on a transient restore failure", async () => {
    const { session, saved, api } = setup();
    api.refreshToken.mockRejectedValueOnce(new ConnectError("offline", Code.Unavailable));
    await session.restore();
    expect(session.getSnapshot()).toMatchObject({ status: "error", retryAction: "restore" });
    expect(saved.token).toBe("saved-refresh");
    await session.retry();
    expect(session.getSnapshot().status).toBe("signed-in");
  });

  it("clears an expired saved session when the server rejects refresh", async () => {
    const { session, saved, api } = setup();
    api.refreshToken.mockRejectedValueOnce(new ConnectError("expired", Code.Unauthenticated));
    await session.restore();
    expect(session.getSnapshot().status).toBe("signed-out");
    expect(saved.token).toBeNull();
  });

  it("clears local state even when remote logout fails", async () => {
    const { session, api, saved, clearCache } = setup();
    await session.signIn("athlete@example.test", "example");
    const previous = session.getSignal();
    api.logout.mockRejectedValueOnce(new ConnectError("offline", Code.Unavailable));
    await expect(session.logOut()).rejects.toMatchObject({ code: Code.Unavailable });
    expect(session.getSnapshot().status).toBe("signed-out");
    expect(previous.aborted).toBe(true);
    expect(saved.token).toBeNull();
    expect(clearCache).toHaveBeenCalled();
  });

  it("does not report signed-out when saved credentials could not be removed", async () => {
    const { session, store, api } = setup();
    await session.signIn("athlete@example.test", "example");
    vi.mocked(store.remove).mockRejectedValueOnce(new Error("SecureStore unavailable"));
    await expect(session.logOut()).rejects.toThrow("SecureStore unavailable");
    expect(session.getSnapshot()).toMatchObject({ status: "error", retryAction: "logout" });
    expect(api.logout).toHaveBeenCalledTimes(1);
    await session.retry();
    expect(session.getSnapshot().status).toBe("signed-out");
  });

  it("can bootstrap again after Strict Mode lifecycle cleanup", async () => {
    const { session } = setup();
    const first = session.restore();
    session.suspend();
    const second = session.restore();
    await Promise.all([first, second]);
    expect(session.getSnapshot().status).toBe("signed-in");
  });

  it("adopts rotated tokens issued after a password change", async () => {
    const { session, saved, api, clock } = setup();
    await session.signIn("athlete@example.test", "example");
    const nextAccess = token("athlete-a", clock.now + 120_000);
    await session.adoptTokens({
      accessToken: nextAccess,
      refreshToken: "post-password-change-refresh",
    });

    expect(saved.token).toBe("post-password-change-refresh");
    expect(await session.getAccessToken()).toBe(nextAccess);
    session.requireFreshToken();
    await session.getAccessToken();
    expect(api.refreshToken).toHaveBeenLastCalledWith(
      { refreshToken: "post-password-change-refresh" },
      expect.anything(),
    );
  });

  it("ignores adoptTokens when signed out and rejects mismatched user tokens", async () => {
    const { session, saved, clock } = setup();
    await session.adoptTokens({
      accessToken: token("athlete-a", clock.now + 60_000),
      refreshToken: "ignored-refresh",
    });
    expect(session.getSnapshot().status).toBe("loading");
    expect(saved.token).toBe("saved-refresh");

    await session.signIn("athlete@example.test", "example");
    await expect(
      session.adoptTokens({
        accessToken: token("athlete-other", clock.now + 60_000),
        refreshToken: "other-refresh",
      }),
    ).rejects.toMatchObject({ code: Code.Unauthenticated });
    expect(saved.token).toBe("login-refresh");
  });
});
