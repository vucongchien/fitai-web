import Link from "next/link";
import { Suspense } from "react";

import { getWorkoutRetryPlan } from "@/features/workout/server/get-workout-retry-plan";
import { PainStopView } from "@/features/workout/ui/live/pain-stop-view";
import { buttonVariants } from "@/shared/ui/button";

export const metadata = { title: "Session stopped | FITAI" };

type StoppedProps = {
  params: Promise<{ sessionId: string }>;
  searchParams: Promise<{ mode?: string }>;
};

async function StoppedContent({ params, searchParams }: StoppedProps) {
  if ((await searchParams).mode !== "ended") return <PainStopView />;
  const { sessionId } = await params;
  const planId = await getWorkoutRetryPlan(sessionId);
  return (
    <main className="mx-auto max-w-lg space-y-4 p-6">
      <h1 className="text-3xl font-bold">Workout stopped</h1>
      <p>Your recorded sets are still in your workout history.</p>
      <div className="flex flex-wrap gap-3">
        {planId ? (
          <Link
            prefetch={false}
            className={buttonVariants()}
            href={`/workouts/live/${encodeURIComponent(planId)}`}
          >
            Train again
          </Link>
        ) : null}
        <Link className={buttonVariants({ variant: "secondary" })} href="/roadmap">
          Back to roadmap
        </Link>
      </div>
    </main>
  );
}

export default function SessionStoppedPage(props: StoppedProps) {
  return (
    <Suspense fallback={<p role="status">Loading workout result…</p>}>
      <StoppedContent {...props} />
    </Suspense>
  );
}
