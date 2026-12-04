import { notFound } from "next/navigation";
import { Suspense } from "react";

import { WorkoutCompletionRewards } from "@/features/workout/ui/live/workout-completion-rewards";
import { LaneSkeleton } from "@/shared/ui/lane-skeleton";

export const metadata = { title: "Workout Rewards | FITAI" };

type RouteProps = { params: Promise<{ sessionId: string }> };

async function RewardsContent({ params }: RouteProps) {
  const { sessionId } = await params;
  const id = sessionId.trim();
  if (!id) notFound();

  return <WorkoutCompletionRewards key={id} sessionId={id} />;
}

export default function WorkoutRewardsPage({ params }: RouteProps) {
  return (
    <Suspense fallback={<LaneSkeleton label="Loading workout rewards" />}>
      <RewardsContent params={params} />
    </Suspense>
  );
}
