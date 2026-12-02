"use server";

import { createClient } from "@connectrpc/connect";
import { cookies } from "next/headers";

import { NotificationService } from "@/shared/api/gen/contracts/generic/notification/v1/service/notification_service_pb";
import { ProfileService } from "@/shared/api/gen/contracts/supporting/profile/v1/service/profile_service_pb";
import { createServerTransport } from "@/shared/api/server/transport";
import { getAccessToken } from "@/shared/auth/session";

import { isAppLocale, LOCALE_COOKIE_NAME, type AppLocale } from "./config";

export type SetLocaleResult =
  | { ok: true; locale: AppLocale }
  | { ok: false; error: string };

const LOCALE_COOKIE_OPTIONS = {
  httpOnly: false,
  maxAge: 60 * 60 * 24 * 365,
  path: "/",
  sameSite: "lax" as const,
  secure: process.env.NODE_ENV === "production",
};

async function syncNotificationLocale(accessToken: string, locale: AppLocale): Promise<void> {
  const client = createClient(NotificationService, createServerTransport(accessToken, locale));
  const current = await client.getNotificationSettings({});
  await client.updateNotificationSettings({
    enablePush: current.enablePush,
    enableEmail: current.enableEmail,
    enableSms: current.enableSms,
    quietHoursStart: current.quietHoursStart,
    quietHoursEnd: current.quietHoursEnd,
    preferredLocale: locale,
  });
}

async function syncPreferredLocaleToBackend(
  locale: AppLocale,
  providedAccessToken?: string,
): Promise<void> {
  if (!process.env.FITAI_RPC_URL) {
    return;
  }

  try {
    const accessToken = providedAccessToken ?? (await getAccessToken());
    if (!accessToken) {
      return;
    }

    const profileClient = createClient(ProfileService, createServerTransport(accessToken, locale));
    const results = await Promise.allSettled([
      profileClient.saveHealthProfile({ preferredLocale: locale }),
      syncNotificationLocale(accessToken, locale),
    ]);

    for (const result of results) {
      if (result.status === "rejected") {
        console.warn("[setLocaleAction] Partial backend locale sync failure:", result.reason);
      }
    }
  } catch (error) {
    console.warn("[setLocaleAction] Failed to sync preferredLocale to backend:", error);
  }
}

export async function syncLocaleOnLogin(accessToken: string): Promise<AppLocale | null> {
  if (!process.env.FITAI_RPC_URL || !accessToken) {
    return null;
  }

  try {
    const cookieStore = await cookies();
    const existingCookie = cookieStore.get(LOCALE_COOKIE_NAME)?.value;
    if (isAppLocale(existingCookie)) {
      return null;
    }

    const profileClient = createClient(ProfileService, createServerTransport(accessToken));
    const profile = await profileClient.getProfile({});
    if (isAppLocale(profile.preferredLocale)) {
      cookieStore.set(LOCALE_COOKIE_NAME, profile.preferredLocale, LOCALE_COOKIE_OPTIONS);
      return profile.preferredLocale;
    }
    return null;
  } catch (error) {
    console.warn("[syncLocaleOnLogin] Best-effort locale hydration skipped:", error);
    return null;
  }
}

export async function setLocaleAction(nextLocale: AppLocale): Promise<SetLocaleResult> {
  if (!isAppLocale(nextLocale)) {
    return { ok: false, error: "Unsupported locale." };
  }

  const cookieStore = await cookies();
  cookieStore.set(LOCALE_COOKIE_NAME, nextLocale, LOCALE_COOKIE_OPTIONS);

  await syncPreferredLocaleToBackend(nextLocale);

  return { ok: true, locale: nextLocale };
}
