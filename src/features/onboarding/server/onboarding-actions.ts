"use server";

import { createClient } from "@connectrpc/connect";

import { ProfileService } from "@/shared/api/gen/contracts/supporting/profile/v1/service/profile_service_pb";
import { createServerTransport } from "@/shared/api/server/transport";
import { getAccessToken } from "@/shared/auth/session";

import { saveInputForFields } from "../domain/onboarding-mapper";
import type { OnboardingFormValues } from "../domain/onboarding-schema";

export interface OnboardingSaveResult {
  ok: boolean;
  message: string;
  /** Field codes a roadmap still needs; empty once one can be generated. */
  missingForPlan: string[];
  /** Field codes a menu still needs. */
  missingForMenu: string[];
}

/** Saves one onboarding step; `finish` marks onboarding finished. */
export async function saveOnboardingStepAction(
  values: OnboardingFormValues,
  fields: readonly string[],
  opts: { finish: boolean; timeZone: string },
): Promise<OnboardingSaveResult> {
  try {
    const client = createClient(ProfileService, createServerTransport(await getAccessToken()));
    const res = await client.saveHealthProfile({
      ...saveInputForFields(values, fields),
      // Empty keeps the stored zone; slot times are wall clock in it.
      timezone: opts.timeZone,
      finishOnboarding: opts.finish,
    });
    return {
      ok: true,
      message: res.message || "Saved",
      missingForPlan: [...res.missingForPlan],
      missingForMenu: [...res.missingForMenu],
    };
  } catch (error) {
    console.error(
      "[gRPC ProfileService.SaveHealthProfile] Error:",
      (error as Error)?.message || error,
    );
    return {
      ok: false,
      message: (error as Error)?.message || "Could not save your answers. Please try again.",
      missingForPlan: [],
      missingForMenu: [],
    };
  }
}
