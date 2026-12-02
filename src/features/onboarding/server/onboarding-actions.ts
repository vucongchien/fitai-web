"use server";

import { createClient } from "@connectrpc/connect";

import { ProfileService } from "@/shared/api/gen/contracts/supporting/profile/v1/service/profile_service_pb";
import { createServerTransport } from "@/shared/api/server/transport";
import { getAccessToken } from "@/shared/auth/session";
import { getRequestLocale } from "@/shared/i18n/server";

import { saveInputForFields } from "../domain/onboarding-mapper";
import type { OnboardingFormValues } from "../domain/onboarding-schema";

export interface OnboardingSaveResult {
  ok: boolean;
  message: string;
  /** Field codes still missing; the plan and the menu start once it is empty. */
  missingFields: string[];
}

/** Saves one onboarding step; `finish` marks onboarding finished. */
export async function saveOnboardingStepAction(
  values: OnboardingFormValues,
  fields: readonly string[],
  opts: { finish: boolean; timeZone: string },
): Promise<OnboardingSaveResult> {
  try {
    const [accessToken, locale] = await Promise.all([getAccessToken(), getRequestLocale()]);
    const client = createClient(ProfileService, createServerTransport(accessToken, locale));
    const res = await client.saveHealthProfile({
      ...saveInputForFields(values, fields),
      // Empty keeps the stored zone; slot times are wall clock in it.
      timezone: opts.timeZone,
      finishOnboarding: opts.finish,
      preferredLocale: locale,
    });
    return {
      ok: true,
      message: res.message || "Saved",
      missingFields: [...res.missingFields],
    };
  } catch (error) {
    console.error(
      "[gRPC ProfileService.SaveHealthProfile] Error:",
      (error as Error)?.message || error,
    );
    return {
      ok: false,
      message: (error as Error)?.message || "Could not save your answers. Please try again.",
      missingFields: [],
    };
  }
}
