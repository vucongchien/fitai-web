import "server-only";
import type { AbstractIntlMessages } from "next-intl";

import enAdminTraining from "../../../messages/en/adminTraining.json";
import enAuth from "../../../messages/en/auth.json";
import enChallenge from "../../../messages/en/challenge.json";
import enCommon from "../../../messages/en/common.json";
import enHome from "../../../messages/en/home.json";
import enLab from "../../../messages/en/lab.json";
import enLanding from "../../../messages/en/landing.json";
import enLive from "../../../messages/en/live.json";
import enNutrition from "../../../messages/en/nutrition.json";
import enOnboarding from "../../../messages/en/onboarding.json";
import enPartner from "../../../messages/en/partner.json";
import enProfile from "../../../messages/en/profile.json";
import enSettings from "../../../messages/en/settings.json";
import enSocial from "../../../messages/en/social.json";
import enWorkout from "../../../messages/en/workout.json";
import viAdminTraining from "../../../messages/vi/adminTraining.json";
import viAuth from "../../../messages/vi/auth.json";
import viChallenge from "../../../messages/vi/challenge.json";
import viCommon from "../../../messages/vi/common.json";
import viHome from "../../../messages/vi/home.json";
import viLab from "../../../messages/vi/lab.json";
import viLanding from "../../../messages/vi/landing.json";
import viLive from "../../../messages/vi/live.json";
import viNutrition from "../../../messages/vi/nutrition.json";
import viOnboarding from "../../../messages/vi/onboarding.json";
import viPartner from "../../../messages/vi/partner.json";
import viProfile from "../../../messages/vi/profile.json";
import viSettings from "../../../messages/vi/settings.json";
import viSocial from "../../../messages/vi/social.json";
import viWorkout from "../../../messages/vi/workout.json";
import type { AppLocale } from "./config";

const MESSAGES = {
  en: {
    adminTraining: enAdminTraining,
    auth: enAuth,
    challenge: enChallenge,
    common: enCommon,
    home: enHome,
    lab: enLab,
    landing: enLanding,
    live: enLive,
    nutrition: enNutrition,
    onboarding: enOnboarding,
    partner: enPartner,
    profile: enProfile,
    settings: enSettings,
    social: enSocial,
    workout: enWorkout,
  },
  vi: {
    adminTraining: viAdminTraining,
    auth: viAuth,
    challenge: viChallenge,
    common: viCommon,
    home: viHome,
    lab: viLab,
    landing: viLanding,
    live: viLive,
    nutrition: viNutrition,
    onboarding: viOnboarding,
    partner: viPartner,
    profile: viProfile,
    settings: viSettings,
    social: viSocial,
    workout: viWorkout,
  },
} satisfies Record<AppLocale, AbstractIntlMessages>;

export type I18nNamespace = keyof (typeof MESSAGES)["en"];

/** Every namespace for the server; the bundles stay server-side. */
export function getAllMessages(locale: AppLocale): AbstractIntlMessages {
  return MESSAGES[locale];
}

/** Only the namespaces a client subtree needs, so pages ship just their own strings. */
export function pickMessages(
  locale: AppLocale,
  namespaces: readonly I18nNamespace[],
): AbstractIntlMessages {
  return Object.fromEntries(namespaces.map((ns) => [ns, MESSAGES[locale][ns]]));
}
