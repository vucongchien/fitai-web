import { describe, expect, it } from "vitest";

import { parseMobileOAuthReturn } from "@/shared/auth/mobile-oauth-return";
import { buildErrorPopupHtml, buildPopupHtml, popupResponse } from "@/shared/auth/popup-html";
import {
  invitePath,
  isPublicSoloInvitePath,
  parseInviteCode,
  safeInternalRedirect,
} from "@/shared/auth/solo-invite-redirect";

function encodeBase64Url(obj: unknown): string {
  return Buffer.from(JSON.stringify(obj), "utf8")
    .toString("base64")
    .replaceAll("+", "-")
    .replaceAll("/", "_")
    .replaceAll("=", "");
}

describe("parseMobileOAuthReturn", () => {
  const validHex = "a".repeat(64);

  it("returns web when state does not start with m1.", () => {
    expect(parseMobileOAuthReturn("google", new URLSearchParams("state=abc"))).toEqual({
      kind: "web",
    });
    expect(parseMobileOAuthReturn("google", new URLSearchParams())).toEqual({ kind: "web" });
  });

  it("returns invalid for malformed state or mismatched provider/returnUri", () => {
    expect(
      parseMobileOAuthReturn("google", new URLSearchParams(`state=m1.${"x".repeat(4100)}`)),
    ).toEqual({ kind: "invalid" });
    expect(parseMobileOAuthReturn("google", new URLSearchParams("state=m1.onlytwo"))).toEqual({
      kind: "invalid",
    });
    expect(
      parseMobileOAuthReturn(
        "google",
        new URLSearchParams(
          `state=m1.${encodeBase64Url({ provider: "apple", returnUri: "fitai://oauth-return" })}.${validHex}`,
        ),
      ),
    ).toEqual({ kind: "invalid" });
    expect(
      parseMobileOAuthReturn(
        "google",
        new URLSearchParams(
          `state=m1.${encodeBase64Url({ provider: "google", returnUri: "https://evil.com" })}.${validHex}`,
        ),
      ),
    ).toEqual({ kind: "invalid" });
  });

  it("returns mobile redirect URL with code or access_denied error", () => {
    const state = `m1.${encodeBase64Url({
      provider: "google",
      returnUri: "fitai-preview://oauth-return",
    })}.${validHex}`;

    const ok = parseMobileOAuthReturn(
      "google",
      new URLSearchParams({ state, code: "auth-code-123" }),
    );
    expect(ok.kind).toBe("mobile");
    if (ok.kind === "mobile") {
      const url = new URL(ok.url);
      expect(url.searchParams.get("code")).toBe("auth-code-123");
      expect(url.searchParams.get("state")).toBe(state);
    }

    const denied = parseMobileOAuthReturn(
      "google",
      new URLSearchParams({ state, error: "denied" }),
    );
    expect(denied.kind).toBe("mobile");
    if (denied.kind === "mobile") {
      expect(new URL(denied.url).searchParams.get("error")).toBe("access_denied");
    }
  });
});

describe("solo-invite-redirect helpers", () => {
  it("validates 8-char invite codes and builds safe internal redirects", () => {
    expect(parseInviteCode("abcd2345")).toBe("ABCD2345");
    expect(parseInviteCode("short")).toBeUndefined();
    expect(parseInviteCode(123)).toBeUndefined();

    expect(invitePath("ABCD2345")).toBe("/challenge/invite/ABCD2345");
    expect(safeInternalRedirect("/challenge/invite/abcd2345")).toBe("/challenge/invite/ABCD2345");
    expect(safeInternalRedirect("https://evil.com/challenge/invite/ABCD2345")).toBeUndefined();

    expect(isPublicSoloInvitePath("/challenge/invite/ABCD2345")).toBe(true);
    expect(isPublicSoloInvitePath("/challenge/invite/ABCD2345/opengraph-image.png")).toBe(true);
    expect(isPublicSoloInvitePath("/home")).toBe(false);
  });
});

describe("popup-html helpers", () => {
  it("builds HTML response with safe fallback and clears cookies on error", async () => {
    const okRes = buildPopupHtml("/dashboard", "https://fitai.app");
    expect(okRes.headers.get("Content-Type")).toContain("text/html");
    const okBody = await okRes.text();
    expect(okBody).toContain("OAUTH_COMPLETE");
    expect(okBody).toContain("https://fitai.app");

    const errRes = buildErrorPopupHtml("access_denied", "invalid-origin");
    const errBody = await errRes.text();
    expect(errBody).toContain("OAUTH_ERROR");
    expect(errBody).toContain('"/login?error=access_denied"');
    expect(errRes.cookies.get("fitai_oauth_popup")?.value).toBe("");
    expect(errRes.cookies.get("fitai_oauth_state")?.value).toBe("");

    const unsafeFallback = popupResponse({ type: "OAUTH_COMPLETE" }, "https://evil.com", "*");
    expect(await unsafeFallback.text()).toContain('"/home"');
  });
});
