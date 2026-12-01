"use server";

import { cookies } from "next/headers";

import { isAppLocale, LOCALE_COOKIE_NAME, type AppLocale } from "./config";

export type SetLocaleResult =
  | { ok: true; locale: AppLocale }
  | { ok: false; error: string };

export async function setLocaleAction(nextLocale: AppLocale): Promise<SetLocaleResult> {
  if (!isAppLocale(nextLocale)) {
    return { ok: false, error: "Unsupported locale." };
  }

  const cookieStore = await cookies();
  cookieStore.set(LOCALE_COOKIE_NAME, nextLocale, {
    httpOnly: false,
    maxAge: 60 * 60 * 24 * 365,
    path: "/",
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
  });

  return { ok: true, locale: nextLocale };
}
