import { getTranslations } from "next-intl/server";
import { Suspense } from "react";

import { getLiveSessionData } from "@/features/workout/server/get-live-session-data";
import { LiveWorkout } from "@/features/workout/ui/live/live-workout";
import { I18nClientProvider } from "@/shared/i18n/client-provider";
import { LaneSkeleton } from "@/shared/ui/lane-skeleton";
import { PageTransition } from "@/shared/ui/page-transition";

export const metadata = { title: "Live workout" };

async function LiveWorkoutContent({ params }: { params: Promise<{ sessionId: string }> }) {
  const { sessionId } = await params;
  const plan = await getLiveSessionData(sessionId);
  return <LiveWorkout plan={plan} />;
}

export default async function LiveWorkoutPage({
  params,
}: {
  params: Promise<{ sessionId: string }>;
}) {
  const t = await getTranslations("common");
  return (
    <I18nClientProvider namespaces={["live"]}>
      <PageTransition>
        <Suspense fallback={<LaneSkeleton label={t("loading")} />}>
          <LiveWorkoutContent params={params} />
        </Suspense>
      </PageTransition>
    </I18nClientProvider>
  );
}
