import { createClient } from "@connectrpc/connect";
import { cookies } from "next/headers";
import { NextResponse } from "next/server";

import { AuthService } from "@/shared/api/gen/contracts/generic/auth/v1/service/auth_service_pb";
import { createServerTransport } from "@/shared/api/server/transport";
import {
  clearResponseAuthCookies,
  OAUTH_COOKIE_NAMES,
  SESSION_COOKIE_NAMES,
} from "@/shared/auth/cookies";
import { forgetRefreshToken, refreshSessionTokens } from "@/shared/auth/refresh";
import { INVITE_REDIRECT_COOKIE } from "@/shared/auth/solo-invite-redirect";

const LOGOUT_COOKIES = [
  ...SESSION_COOKIE_NAMES,
  ...OAUTH_COOKIE_NAMES,
  INVITE_REDIRECT_COOKIE,
] as const;

function isAccessTokenExpired(token?: string): boolean {
  if (!token) {
    return true;
  }
  try {
    const part = token.split(".")[1];
    if (!part) {
      return false;
    }
    const base64 = part.replaceAll("-", "+").replaceAll("_", "/");
    const payload = JSON.parse(atob(base64)) as { exp?: number };
    if (typeof payload.exp !== "number") {
      return false;
    }
    return Date.now() >= payload.exp * 1000 - 30_000;
  } catch {
    return false;
  }
}

async function resolveRevocationTokens(
  accessToken: string | undefined,
  refreshToken: string,
): Promise<{ accessToken: string; refreshToken: string }> {
  if (accessToken && !isAccessTokenExpired(accessToken)) {
    return { accessToken, refreshToken };
  }
  const refreshed = await refreshSessionTokens(refreshToken);
  return {
    accessToken: refreshed.accessToken,
    refreshToken: refreshed.refreshToken,
  };
}

async function performLogout(request: Request) {
  const cookieStore = await cookies();
  const accessToken = cookieStore.get("fitai_access_token")?.value;
  const refreshToken = cookieStore.get("fitai_refresh_token")?.value;
  const { origin } = new URL(request.url);

  if (refreshToken && process.env.FITAI_RPC_URL) {
    try {
      const tokens = await resolveRevocationTokens(accessToken, refreshToken);
      const client = createClient(AuthService, createServerTransport(tokens.accessToken));
      const result = await client.logout({ refreshToken: tokens.refreshToken });
      forgetRefreshToken(refreshToken);
      forgetRefreshToken(tokens.refreshToken);
      if (result.success) {
        console.info("[auth/logout] successfully revoked refresh token on gRPC backend");
      } else {
        console.warn("[auth/logout] gRPC AuthService.Logout returned success=false");
      }
    } catch (error) {
      forgetRefreshToken(refreshToken);
      console.warn("[auth/logout] gRPC AuthService.Logout warning:", error);
    }
  }

  const acceptsHtml = request.headers.get("accept")?.includes("text/html");

  const response = acceptsHtml
    ? NextResponse.redirect(new URL("/login", origin))
    : NextResponse.json({ success: true, message: "Logged out successfully" });

  response.headers.set("cache-control", "no-store");
  clearResponseAuthCookies(response, LOGOUT_COOKIES);

  return response;
}

export async function POST(request: Request) {
  return performLogout(request);
}
