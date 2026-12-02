import { Suspense } from "react";

import { getLiveSessionData } from "@/features/workout/server/get-live-session-data";
import { LiveWorkout } from "@/features/workout/ui/live/live-workout";
import { ScopedI18nProvider } from "@/shared/i18n/scoped-provider";
import { getLocalizedMetadata } from "@/shared/i18n/server";
import { LaneSkeleton } from "@/shared/ui/lane-skeleton";
import { PageTransition } from "@/shared/ui/page-transition";

export const generateMetadata = () => getLocalizedMetadata("liveWorkout");

const LIVE_FALLBACK = <LaneSkeleton label="Loading your session" />;

async function LiveWorkoutContent({ params }: { params: Promise<{ sessionId: string }> }) {
  const { sessionId } = await params;
  const plan = await getLiveSessionData(sessionId);
  return (
    <ScopedI18nProvider namespaces={["common", "live"]}>
      <LiveWorkout plan={plan} />
    </ScopedI18nProvider>
  );
}

export default function LiveWorkoutPage({ params }: { params: Promise<{ sessionId: string }> }) {
  return (
    <PageTransition>
      <Suspense fallback={LIVE_FALLBACK}>
        <LiveWorkoutContent params={params} />
      </Suspense>
    </PageTransition>
  );
}
