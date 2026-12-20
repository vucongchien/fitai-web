import { create } from "@bufbuild/protobuf";
import type { Client, Transport } from "@connectrpc/connect";
import { NextRequest } from "next/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { RefreshTokenResponseSchema } from "@/shared/api/gen/contracts/generic/auth/v1/message/auth_messages_pb";
import type { AuthService } from "@/shared/api/gen/contracts/generic/auth/v1/service/auth_service_pb";

type AuthClient = Client<typeof AuthService>;

const mockRefreshToken = vi.fn<AuthClient["refreshToken"]>();

vi.mock<typeof import("@connectrpc/connect")>(import("@connectrpc/connect"), () => ({
  createClient: (_service: unknown, _transport: unknown) => ({
    refreshToken: mockRefreshToken,
  }),
}));

vi.mock<typeof import("@/shared/api/server/transport")>(
  import("@/shared/api/server/transport"),
  () => ({
    createServerTransport: vi.fn<() => Transport>(() => ({}) as Transport),
  }),
);

function makeNextRequest(url: string, cookiesRecord: Record<string, string> = {}) {
  const req = new NextRequest(new URL(url, "http://localhost:3000"));
  for (const [name, value] of Object.entries(cookiesRecord)) {
    req.cookies.set(name, value);
  }
  return req;
}

describe("Middleware Proxy Auto-refresh (src/proxy.ts)", () => {
  beforeEach(() => {
    vi.resetModules();
    vi.stubEnv("FITAI_RPC_URL", "http://backend:8080");
    mockRefreshToken.mockReset();
  });

  afterEach(() => {
    vi.unstubAllEnvs();
    vi.restoreAllMocks();
  });

  it("allows public routes without authentication", async () => {
    const { proxy } = await import("@/proxy");
    const req = makeNextRequest("/login");
    const res = await proxy(req);

    expect(res.status).toBe(200);
    expect(res.headers.get("location")).toBeNull();
  });

  it("serves page URLs from the internal locale tree", async () => {
    const { proxy } = await import("@/proxy");

    const english = await proxy(makeNextRequest("/guides"));
    expect(english.headers.get("x-middleware-rewrite")).toBe("http://localhost:3000/en/guides");

    const vietnamese = await proxy(makeNextRequest("/", { NEXT_LOCALE: "vi" }));
    expect(vietnamese.headers.get("x-middleware-rewrite")).toBe("http://localhost:3000/vi");
  });

  it("keeps the query string when serving from the locale tree", async () => {
    const { proxy } = await import("@/proxy");

    const res = await proxy(makeNextRequest("/guides?q=press&level=1"));
    expect(res.headers.get("x-middleware-rewrite")).toBe(
      "http://localhost:3000/en/guides?q=press&level=1",
    );
  });

  it("keeps the query string when a refreshed session is served from the locale tree", async () => {
    mockRefreshToken.mockResolvedValue(
      create(RefreshTokenResponseSchema, {
        accessToken: "new-access",
        refreshToken: "new-refresh",
      }),
    );
    const { proxy } = await import("@/proxy");

    const res = await proxy(makeNextRequest("/search?q=press", { fitai_refresh_token: "old" }));
    expect(res.headers.get("x-middleware-rewrite")).toBe("http://localhost:3000/en/search?q=press");
  });

  it("redirects a typed locale prefix to the unprefixed URL", async () => {
    const { proxy } = await import("@/proxy");
    const res = await proxy(makeNextRequest("/vi/guides?ref=x"));

    expect(res.status).toBe(307);
    expect(res.headers.get("location")).toBe("http://localhost:3000/guides?ref=x");
  });

  it("serves locale-prefixed metadata images of public pages without auth", async () => {
    const { proxy } = await import("@/proxy");
    const res = await proxy(makeNextRequest("/en/guides/opengraph-image-kdwujv"));

    expect(res.headers.get("location")).toBeNull();
    expect(res.headers.get("x-middleware-rewrite")).toBeNull();
  });

  it("allows crawler, public lab, and guide routes without auth", async () => {
    const { proxy } = await import("@/proxy");

    for (const path of [
      "/lab",
      "/lab/squat",
      "/guides",
      "/guides/4-week-adaptive-roadmap",
      "/robots.txt",
      "/sitemap.xml",
      "/llms.txt",
      "/llms-full.txt",
      "/feed.xml",
      "/knowledge.json",
      "/fitai-indexnow-20261115.txt",
      "/lab/glossary",
      "/opengraph-image",
    ]) {
      const req = makeNextRequest(path);
      const res = await proxy(req);
      expect(res.status).toBe(200);
      expect(res.headers.get("location")).toBeNull();
    }
    expect(mockRefreshToken).not.toHaveBeenCalled();
  });

  it("allows crawler and discovery files (/robots.txt, /sitemap.xml, /llms.txt, /opengraph-image) without auth", async () => {
    const { proxy } = await import("@/proxy");

    for (const path of ["/robots.txt", "/sitemap.xml", "/llms.txt", "/opengraph-image"]) {
      const req = makeNextRequest(path);
      const res = await proxy(req);
      expect(res.status).toBe(200);
      expect(res.headers.get("location")).toBeNull();
    }
    expect(mockRefreshToken).not.toHaveBeenCalled();
  });

  it("redirects to /login when both access_token and refresh_token are absent on private route", async () => {
    const { proxy } = await import("@/proxy");
    const req = makeNextRequest("/home");
    const res = await proxy(req);

    expect(res.status).toBe(307);
    expect(res.headers.get("location")).toContain("/login?redirect=%2Fhome");
  });

  it("allows request to proceed when valid access_token is present", async () => {
    const { proxy } = await import("@/proxy");
    const req = makeNextRequest("/home", { fitai_access_token: "valid_access_token" });
    const res = await proxy(req);

    expect(res.status).toBe(200);
    expect(res.headers.get("location")).toBeNull();
    expect(mockRefreshToken).not.toHaveBeenCalled();
  });

  it("auto-refreshes tokens when access_token is missing but refresh_token exists", async () => {
    mockRefreshToken.mockResolvedValue(
      create(RefreshTokenResponseSchema, {
        accessToken: "new_access_token_123",
        refreshToken: "new_refresh_token_456",
      }),
    );

    const { proxy } = await import("@/proxy");
    const req = makeNextRequest("/roadmap", { fitai_refresh_token: "existing_refresh_token" });
    const res = await proxy(req);

    expect(mockRefreshToken).toHaveBeenCalledTimes(1);
    expect(mockRefreshToken).toHaveBeenCalledWith({ refreshToken: "existing_refresh_token" });
    expect(res.status).toBe(200);

    const setCookieHeader = res.headers.get("set-cookie");
    expect(setCookieHeader).toContain("fitai_access_token=new_access_token_123");
    expect(setCookieHeader).toContain("fitai_refresh_token=new_refresh_token_456");
  });

  it("deletes cookies and redirects to /login when token refresh fails", async () => {
    mockRefreshToken.mockRejectedValue(new Error("Refresh token expired or revoked"));

    const { proxy } = await import("@/proxy");
    const req = makeNextRequest("/profile", { fitai_refresh_token: "expired_refresh_token" });
    const res = await proxy(req);

    expect(mockRefreshToken).toHaveBeenCalledTimes(1);
    expect(res.status).toBe(307);
    expect(res.headers.get("location")).toContain("/login?redirect=%2Fprofile");

    const setCookieHeader = res.headers.get("set-cookie");
    expect(setCookieHeader).toContain("fitai_access_token=;");
    expect(setCookieHeader).toContain("fitai_refresh_token=;");
  });

  it("allows static assets with recognized extensions without authentication", async () => {
    const { proxy } = await import("@/proxy");
    const allowedUrls = [
      "/ort/ort-wasm-simd.wasm",
      "/ort/ort.all.bundle.min.mjs",
      "/models/pose_detector.onnx",
      "/models/rules/squat_rule.json",
      "/models/dialogue/squat_dialogue.json",
      "/images/hero.webp",
      "/icons/icon.svg",
      "/site.webmanifest",
    ];

    for (const url of allowedUrls) {
      const req = makeNextRequest(url);
      const res = await proxy(req);
      expect(res.status).toBe(200);
      expect(res.headers.get("location")).toBeNull();
    }
  });

  it("redirects unauthenticated requests to dot-containing routes that are not static assets", async () => {
    const { proxy } = await import("@/proxy");
    const protectedUrls = ["/profile.settings", "/admin.json", "/community/user.dr.john"];

    for (const url of protectedUrls) {
      const req = makeNextRequest(url);
      const res = await proxy(req);
      expect(res.status).toBe(307);
      expect(res.headers.get("location")).toContain("/login");
    }
  });

  it.each([
    ["http://localhost:3000", "/partner/dashboard"],
    ["http://partner.localhost:3000", "/dashboard"],
  ])(
    "redirects an unauthenticated partner dashboard on %s to the partner login",
    async (origin, pathname) => {
      const { proxy } = await import("@/proxy");
      const headers = { host: new URL(origin).host };
      const response = await proxy(new NextRequest(origin + pathname, { headers }));

      expect(response.status).toBe(307);
      expect(response.headers.get("location")).toBe(origin + "/partner/login");

      const login = await proxy(new NextRequest(origin + "/partner/login?next=apply", { headers }));
      expect(login.status).toBe(200);
      expect(login.headers.get("location")).toBeNull();
    },
  );

  it("redirects a partner with an expired refresh token to the partner login", async () => {
    mockRefreshToken.mockRejectedValue(new Error("Refresh token expired"));
    const { proxy } = await import("@/proxy");
    const request = makeNextRequest("/partner/dashboard", { fitai_refresh_token: "expired" });
    const response = await proxy(request);

    expect(response.status).toBe(307);
    expect(response.headers.get("location")).toBe("http://localhost:3000/partner/login");
    expect(response.headers.get("set-cookie")).toContain("fitai_refresh_token=;");
  });

  describe("approved partner link", () => {
    const approvedPath = "/partner/dashboard?approved=1";
    const tokenWithRole = (role: string) =>
      `header.${btoa(JSON.stringify({ role, exp: Math.floor(Date.now() / 1000) + 600 }))}.signature`;

    it.each([
      ["http://localhost:3000", "/partner/dashboard?approved=1"],
      ["http://partner.localhost:3000", "/dashboard?approved=1"],
    ])("loads the new role on %s without another sign-in", async (origin, path) => {
      const brandToken = tokenWithRole("brand");
      mockRefreshToken.mockResolvedValue(
        create(RefreshTokenResponseSchema, {
          accessToken: brandToken,
          refreshToken: "new-refresh",
        }),
      );
      const { proxy } = await import("@/proxy");
      const request = new NextRequest(origin + path, { headers: { host: new URL(origin).host } });
      request.cookies.set("fitai_access_token", tokenWithRole("user"));
      request.cookies.set("fitai_refresh_token", "old-refresh");
      const response = await proxy(request);

      expect(mockRefreshToken).toHaveBeenCalledExactlyOnceWith({ refreshToken: "old-refresh" });
      expect(response.headers.get("location")).toBeNull();
      expect(response.headers.get("set-cookie")).toContain(`fitai_access_token=${brandToken}`);
      expect(response.headers.get("x-middleware-request-cookie")).toContain(brandToken);
    });

    it.each([
      ["a member opens the dashboard directly", "/partner/dashboard", "user"],
      ["the token already has the brand role", approvedPath, "brand"],
      ["the flag is on another page", "/home?approved=1", "user"],
    ])("does not refresh when %s", async (_case, path, role) => {
      const { proxy } = await import("@/proxy");
      const response = await proxy(
        makeNextRequest(path, {
          fitai_access_token: tokenWithRole(role),
          fitai_refresh_token: "refresh",
        }),
      );

      expect(mockRefreshToken).not.toHaveBeenCalled();
      expect(response.headers.get("location")).toBeNull();
    });

    it("keeps a valid session when the role refresh fails", async () => {
      mockRefreshToken.mockRejectedValue(new Error("backend unavailable"));
      const { proxy } = await import("@/proxy");
      const response = await proxy(
        makeNextRequest(approvedPath, {
          fitai_access_token: tokenWithRole("user"),
          fitai_refresh_token: "refresh",
        }),
      );

      expect(mockRefreshToken).toHaveBeenCalledTimes(1);
      expect(response.headers.get("location")).toBeNull();
      expect(response.headers.get("set-cookie")).toBeNull();
    });

    it("keeps a valid session that has no refresh token", async () => {
      const { proxy } = await import("@/proxy");
      const response = await proxy(
        makeNextRequest(approvedPath, { fitai_access_token: tokenWithRole("user") }),
      );

      expect(response.headers.get("location")).toBeNull();
    });
  });

  it("allows /admin/login without authentication and redirects unauthenticated /admin/* to /admin/login", async () => {
    const { proxy } = await import("@/proxy");

    const loginRes = await proxy(makeNextRequest("/admin/login"));
    expect(loginRes.status).toBe(200);
    expect(loginRes.headers.get("location")).toBeNull();

    const adminRes = await proxy(makeNextRequest("/admin/users"));
    expect(adminRes.status).toBe(307);
    expect(adminRes.headers.get("location")).toContain("/admin/login?redirect=%2Fadmin%2Fusers");
  });
});
