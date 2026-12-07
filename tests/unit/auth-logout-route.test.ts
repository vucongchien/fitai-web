import { create } from "@bufbuild/protobuf";
import type { Client, Transport } from "@connectrpc/connect";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import {
  LogoutResponseSchema,
  RefreshTokenResponseSchema,
} from "@/shared/api/gen/contracts/generic/auth/v1/message/auth_messages_pb";
import type { AuthService } from "@/shared/api/gen/contracts/generic/auth/v1/service/auth_service_pb";

type AuthClient = Client<typeof AuthService>;

const mockCookieSet = vi.fn();
const mockGetCookie = vi.fn<(name: string) => { value: string } | undefined>();

vi.mock<typeof import("next/server")>(import("next/server"), () => {
  class FakeNextResponse {
    status: number;
    headers: Headers;
    bodyText: string | null;
    cookies = { set: mockCookieSet };

    constructor(bodyText: string | null, init?: ResponseInit) {
      this.status = init?.status ?? 200;
      this.headers = new Headers(init?.headers);
      this.bodyText = bodyText;
    }

    static redirect(url: URL | string, init?: { status?: number }) {
      const res = new FakeNextResponse(null, { status: init?.status ?? 302 });
      res.headers.set("location", url.toString());
      return res;
    }

    static json(data: unknown, init?: ResponseInit) {
      const res = new FakeNextResponse(JSON.stringify(data), {
        status: init?.status ?? 200,
        headers: { "content-type": "application/json" },
      });
      return res;
    }
  }

  return { NextResponse: FakeNextResponse };
});

vi.mock<typeof import("next/headers")>(import("next/headers"), () => ({
  cookies: () => Promise.resolve({ get: mockGetCookie }),
}));

const mockLogout = vi.fn<AuthClient["logout"]>();
const mockRefreshToken = vi.fn<AuthClient["refreshToken"]>();
const mockCreateServerTransport = vi.fn<(accessToken?: string) => Transport>(
  () => ({}) as Transport,
);

vi.mock<typeof import("@connectrpc/connect")>(import("@connectrpc/connect"), () => ({
  createClient: (_service: unknown, _transport: unknown) => ({
    logout: mockLogout,
    refreshToken: mockRefreshToken,
  }),
}));

vi.mock<typeof import("@/shared/api/server/transport")>(
  import("@/shared/api/server/transport"),
  () => ({
    createServerTransport: (accessToken?: string) => mockCreateServerTransport(accessToken),
  }),
);

function makeJwt(expOffsetSeconds: number): string {
  const header = Buffer.from(JSON.stringify({ alg: "RS256", typ: "JWT" })).toString("base64url");
  const payload = Buffer.from(
    JSON.stringify({ sub: "user-1", exp: Math.floor(Date.now() / 1000) + expOffsetSeconds }),
  ).toString("base64url");
  return `${header}.${payload}.sig`;
}

function makeRequest(url: string, init?: RequestInit) {
  return new Request(url, init);
}

describe("/api/auth/logout Route Handler", () => {
  const ORIGIN = "http://localhost:3000";

  beforeEach(() => {
    vi.resetModules();
    vi.stubEnv("FITAI_RPC_URL", "http://backend:8080");
    mockLogout.mockReset();
    mockRefreshToken.mockReset();
    mockCreateServerTransport.mockClear();
    mockGetCookie.mockReset();
    mockCookieSet.mockReset();
  });

  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("passes accessToken to AuthService.Logout and expires all auth cookies", async () => {
    const validAccessToken = makeJwt(600);
    mockGetCookie.mockImplementation((name: string) => {
      if (name === "fitai_access_token") {
        return { value: validAccessToken };
      }
      if (name === "fitai_refresh_token") {
        return { value: "valid_refresh_token_123" };
      }
      return;
    });

    mockLogout.mockResolvedValue(
      create(LogoutResponseSchema, { success: true, message: "Revoked" }),
    );

    const { POST } = await import("@/app/api/auth/logout/route");
    const res = await POST(
      makeRequest(`${ORIGIN}/api/auth/logout`, {
        method: "POST",
        headers: { accept: "application/json" },
      }),
    );

    expect(mockRefreshToken).not.toHaveBeenCalled();
    expect(mockCreateServerTransport).toHaveBeenCalledWith(validAccessToken);
    expect(mockLogout).toHaveBeenCalledWith({ refreshToken: "valid_refresh_token_123" });
    expect(res.headers.get("cache-control")).toBe("no-store");

    for (const cookieName of [
      "fitai_access_token",
      "fitai_refresh_token",
      "fitai_user_id",
      "fitai_user_name",
      "fitai_oauth_state",
      "fitai_oauth_popup",
      "fitai_post_login_redirect",
    ]) {
      expect(mockCookieSet).toHaveBeenCalledWith(
        cookieName,
        "",
        expect.objectContaining({ maxAge: 0, path: "/", httpOnly: true }),
      );
    }
    expect(res.status).toBe(200);
  });

  it("refreshes an expired access token before revoking the rotated refresh token", async () => {
    const expiredAccessToken = makeJwt(-60);
    const freshAccessToken = makeJwt(900);
    mockGetCookie.mockImplementation((name: string) => {
      if (name === "fitai_access_token") {
        return { value: expiredAccessToken };
      }
      if (name === "fitai_refresh_token") {
        return { value: "stale_refresh_token" };
      }
      return;
    });

    mockRefreshToken.mockResolvedValue(
      create(RefreshTokenResponseSchema, {
        accessToken: freshAccessToken,
        refreshToken: "rotated_refresh_token",
      }),
    );
    mockLogout.mockResolvedValue(
      create(LogoutResponseSchema, { success: true, message: "Revoked" }),
    );

    const { POST } = await import("@/app/api/auth/logout/route");
    const res = await POST(makeRequest(`${ORIGIN}/api/auth/logout`, { method: "POST" }));

    expect(mockRefreshToken).toHaveBeenCalledWith({ refreshToken: "stale_refresh_token" });
    expect(mockCreateServerTransport).toHaveBeenCalledWith(freshAccessToken);
    expect(mockLogout).toHaveBeenCalledWith({ refreshToken: "rotated_refresh_token" });
    expect(res.status).toBe(200);
  });

  it("expires both domain-scoped and host-only cookies in production", async () => {
    vi.stubEnv("NODE_ENV", "production");
    mockGetCookie.mockReturnValue(undefined);

    const { POST } = await import("@/app/api/auth/logout/route");
    const res = await POST(makeRequest(`${ORIGIN}/api/auth/logout`, { method: "POST" }));

    expect(mockCookieSet).toHaveBeenCalledWith(
      "fitai_access_token",
      "",
      expect.objectContaining({
        domain: ".chien.id.vn",
        maxAge: 0,
        path: "/",
        secure: true,
        httpOnly: true,
      }),
    );
    expect(mockCookieSet).toHaveBeenCalledWith(
      "fitai_refresh_token",
      "",
      expect.objectContaining({
        domain: ".chien.id.vn",
        maxAge: 0,
        path: "/",
        secure: true,
        httpOnly: true,
      }),
    );
    const hostFallbackHeader = res.headers.get("set-cookie");
    expect(hostFallbackHeader).toContain("fitai_access_token=; Path=/; Max-Age=0;");
    expect(hostFallbackHeader).toContain("fitai_refresh_token=; Path=/; Max-Age=0;");
    expect(res.status).toBe(200);
  });

  it("redirects to /login when request accepts text/html via POST", async () => {
    mockGetCookie.mockReturnValue({ value: makeJwt(600) });
    mockLogout.mockResolvedValue(create(LogoutResponseSchema, { success: true, message: "OK" }));

    const { POST } = await import("@/app/api/auth/logout/route");
    const res = await POST(
      makeRequest(`${ORIGIN}/api/auth/logout`, {
        method: "POST",
        headers: { accept: "text/html" },
      }),
    );

    expect(res.status).toBe(302);
    expect(res.headers.get("location")).toContain("/login");
    expect(mockCookieSet).toHaveBeenCalledWith(
      "fitai_access_token",
      "",
      expect.objectContaining({ maxAge: 0 }),
    );
    expect(mockCookieSet).toHaveBeenCalledWith(
      "fitai_refresh_token",
      "",
      expect.objectContaining({ maxAge: 0 }),
    );
  });

  it("does not expose HTTP GET method to prevent CSRF logout attacks", async () => {
    const routeModule = (await import("@/app/api/auth/logout/route")) as Record<string, unknown>;
    expect(routeModule.GET).toBeUndefined();
    expect(typeof routeModule.POST).toBe("function");
  });

  it("safely proceeds and clears cookies even if gRPC AuthService.Logout throws", async () => {
    mockGetCookie.mockReturnValue({ value: makeJwt(600) });
    mockLogout.mockRejectedValue(new Error("gRPC server unreachable"));

    const { POST } = await import("@/app/api/auth/logout/route");
    const res = await POST(
      makeRequest(`${ORIGIN}/api/auth/logout`, {
        method: "POST",
      }),
    );

    expect(mockLogout).toHaveBeenCalled();
    expect(mockCookieSet).toHaveBeenCalledWith(
      "fitai_access_token",
      "",
      expect.objectContaining({ maxAge: 0 }),
    );
    expect(mockCookieSet).toHaveBeenCalledWith(
      "fitai_refresh_token",
      "",
      expect.objectContaining({ maxAge: 0 }),
    );
    expect(res.status).toBe(200);
  });

  it("handles logout without refresh_token cookie gracefully", async () => {
    mockGetCookie.mockReturnValue(undefined);

    const { POST } = await import("@/app/api/auth/logout/route");
    const res = await POST(
      makeRequest(`${ORIGIN}/api/auth/logout`, {
        method: "POST",
      }),
    );

    expect(mockLogout).not.toHaveBeenCalled();
    expect(mockCookieSet).toHaveBeenCalledWith(
      "fitai_access_token",
      "",
      expect.objectContaining({ maxAge: 0 }),
    );
    expect(res.status).toBe(200);
  });
});
