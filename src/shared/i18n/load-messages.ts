import type { AbstractIntlMessages } from "next-intl";

import type { AppLocale } from "./config";

export const I18N_NAMESPACES = [
  "common",
  "settings",
  "home",
  "profile",
  "workout",
  "nutrition",
  "social",
  "challenge",
  "landing",
  "auth",
  "onboarding",
  "live",
] as const;

export type I18nNamespace = (typeof I18N_NAMESPACES)[number];

type NamespaceModule = { default: Record<string, unknown> };

const namespaceLoaders: Record<
  AppLocale,
  Record<I18nNamespace, () => Promise<NamespaceModule>>
> = {
  vi: {
    common: () => import("../../../messages/vi/common.json"),
    settings: () => import("../../../messages/vi/settings.json"),
    home: () => import("../../../messages/vi/home.json"),
    profile: () => import("../../../messages/vi/profile.json"),
    workout: () => import("../../../messages/vi/workout.json"),
    nutrition: () => import("../../../messages/vi/nutrition.json"),
    social: () => import("../../../messages/vi/social.json"),
    challenge: () => import("../../../messages/vi/challenge.json"),
    landing: () => import("../../../messages/vi/landing.json"),
    auth: () => import("../../../messages/vi/auth.json"),
    onboarding: () => import("../../../messages/vi/onboarding.json"),
    live: () => import("../../../messages/vi/live.json"),
  },
  en: {
    common: () => import("../../../messages/en/common.json"),
    settings: () => import("../../../messages/en/settings.json"),
    home: () => import("../../../messages/en/home.json"),
    profile: () => import("../../../messages/en/profile.json"),
    workout: () => import("../../../messages/en/workout.json"),
    nutrition: () => import("../../../messages/en/nutrition.json"),
    social: () => import("../../../messages/en/social.json"),
    challenge: () => import("../../../messages/en/challenge.json"),
    landing: () => import("../../../messages/en/landing.json"),
    auth: () => import("../../../messages/en/auth.json"),
    onboarding: () => import("../../../messages/en/onboarding.json"),
    live: () => import("../../../messages/en/live.json"),
  },
};

/** Load only the requested locale and namespaces via dynamic import. */
export async function loadNamespaceMessages(
  locale: AppLocale,
  namespaces: readonly I18nNamespace[],
): Promise<AbstractIntlMessages> {
  const uniqueNamespaces = Array.from(new Set(namespaces));
  const entries = await Promise.all(
    uniqueNamespaces.map(async (namespace) => {
      const mod = await namespaceLoaders[locale][namespace]();
      return [namespace, mod.default] as const;
    }),
  );
  return Object.fromEntries(entries) as AbstractIntlMessages;
}
