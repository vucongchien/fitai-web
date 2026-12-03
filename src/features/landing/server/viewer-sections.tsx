import "server-only";
import { cache } from "react";

import type { LandingViewer } from "@/features/landing/model/landing-viewer";
import { LandingHeader } from "@/features/landing/ui/landing-header";
import { TrialConsultSection } from "@/features/landing/ui/trial-consult-section";
import { getDisplayName } from "@/features/profile/server/get-display-name";
import { getAuthenticatedSession } from "@/shared/auth/session";

const getViewer = cache(async (): Promise<LandingViewer> => {
  const { accessToken } = await getAuthenticatedSession();
  return accessToken ? { name: await getDisplayName() } : null;
});

export async function ViewerLandingHeader() {
  return <LandingHeader viewer={await getViewer()} />;
}

export async function ViewerTrialConsultSection() {
  return <TrialConsultSection viewer={await getViewer()} />;
}
