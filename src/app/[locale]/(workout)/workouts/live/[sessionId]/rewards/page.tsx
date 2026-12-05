import { notFound } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { Suspense } from "react";

import { WorkoutCompletionRewards } from "@/features/workout/ui/live/workout-completion-rewards";
import { I18nClientProvider } from "@/shared/i18n/client-provider";
import { LaneSkeleton } from "@/shared/ui/lane-skeleton";

export const metadata = { title: "Workout Rewards | FITAI" };

type RouteProps = { params: Promise<{ sessionId: string }> };

async function RewardsContent({ params }: RouteProps) {
  const { sessionId } = await params;
  const id = sessionId.trim();
  if (!id) notFound();

  return <WorkoutCompletionRewards key={id} sessionId={id} />;
}

export default async function WorkoutRewardsPage({ params }: RouteProps) {
  const t = await getTranslations("common");
  return (
    <I18nClientProvider namespaces={["live"]}>
      <Suspense fallback={<LaneSkeleton label={t("loading")} />}>
        <RewardsContent params={params} />
      </Suspense>
    </I18nClientProvider>
  );
}
