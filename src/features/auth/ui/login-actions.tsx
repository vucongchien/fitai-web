"use client";

import { useTranslations } from "next-intl";
import { useCallback, useState } from "react";

import { safeInternalRedirect } from "@/shared/auth/solo-invite-redirect";
import { Button } from "@/shared/ui/button";

import { FacebookMark, GoogleMark } from "./provider-marks";

export type OAuthProvider = "google" | "facebook";

export type OAuthMessage =
  | { type: "OAUTH_COMPLETE"; dest?: string }
  | { type: "OAUTH_ERROR"; message?: string };

export function openOAuthPopup(provider: OAuthProvider, destination?: string) {
  const params = new URLSearchParams({ popup: "1" });
  const invitePath = safeInternalRedirect(destination);
  if (invitePath) params.set("redirect", invitePath);
  const url = `/api/auth/oauth/${provider}?${params.toString()}`;
  const popup = window.open(url, "oauth_popup", "popup=yes,width=500,height=650");

  if (!popup) {
    window.location.assign(url);
    return null;
  }

  return popup;
}

export function LoginActions() {
  const t = useTranslations("auth");
  const [pending, setPending] = useState(false);

  const continueWith = useCallback(
    (provider: OAuthProvider) => {
      if (pending) {
        return;
      }
      setPending(true);

      const popup = openOAuthPopup(provider);
      if (!popup) {
        return;
      }

      let cleanedUp = false;
      let pollClosed: number | null = null;

      const onMessage = (event: MessageEvent<OAuthMessage>) => {
        if (event.origin !== window.location.origin) {
          return;
        }
        if (event.data?.type === "OAUTH_COMPLETE") {
          try {
            popup.close();
          } catch {}
          cleanup();
          const dest =
            typeof event.data.dest === "string" && event.data.dest.startsWith("/")
              ? event.data.dest
              : "/home";
          window.location.assign(dest);
          return;
        }

        if (event.data?.type === "OAUTH_ERROR") {
          try {
            popup.close();
          } catch {}
          cleanup();
          console.error(`[LoginActions] OAuth error: ${event.data.message ?? "unknown"}`);
        }
      };

      const cleanup = () => {
        if (cleanedUp) {
          return;
        }
        cleanedUp = true;
        window.removeEventListener("message", onMessage);
        if (pollClosed !== null) {
          window.clearInterval(pollClosed);
          pollClosed = null;
        }
        setPending(false);
      };

      window.addEventListener("message", onMessage);

      pollClosed = window.setInterval(() => {
        if (popup.closed) {
          cleanup();
        }
      }, 300);
    },
    [pending],
  );

  return (
    <div className="login-actions">
      <Button
        className="login-provider"
        disabled={pending}
        id="login-google"
        loading={pending}
        onClick={() => continueWith("google")}
        size="large"
        type="button"
      >
        <span aria-hidden="true" className="login-provider__mark login-provider__mark--google">
          <GoogleMark />
        </span>
        {t("common.continueWithGoogle")}
      </Button>
      <Button
        className="login-provider"
        disabled={pending}
        id="login-facebook"
        onClick={() => continueWith("facebook")}
        size="large"
        type="button"
        variant="secondary"
      >
        <span aria-hidden="true" className="login-provider__mark login-provider__mark--facebook">
          <FacebookMark />
        </span>
        {t("common.continueWithFacebook")}
      </Button>
    </div>
  );
}
