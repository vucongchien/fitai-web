"use server";

import { createClient } from "@connectrpc/connect";
import { cookies } from "next/headers";
import { after } from "next/server";

import { ProfileService } from "@/shared/api/gen/contracts/supporting/profile/v1/service/profile_service_pb";
import { createServerTransport } from "@/shared/api/server/transport";
import { getAccessToken } from "@/shared/auth/session";

import { isAppLocale, LOCALE_COOKIE_NAME, type AppLocale } from "./config";

const ONE_YEAR_SECONDS = 60 * 60 * 24 * 365;

/** Sets the cookie the proxy reads; the profile copy syncs after the response. */
export async function setLocaleAction(locale: AppLocale): Promise<boolean> {
  if (!isAppLocale(locale)) {
    return false;
  }
  const cookieStore = await cookies();
  cookieStore.set(LOCALE_COOKIE_NAME, locale, {
    maxAge: ONE_YEAR_SECONDS,
    path: "/",
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
  });

  const accessToken = await getAccessToken();
  if (accessToken && process.env.FITAI_RPC_URL) {
    after(async () => {
      try {
        const profile = createClient(ProfileService, createServerTransport(accessToken));
        await profile.saveHealthProfile({ preferredLocale: locale });
      } catch (error) {
        console.warn("[setLocaleAction] profile locale sync failed:", error);
      }
    });
  }
  return true;
}
