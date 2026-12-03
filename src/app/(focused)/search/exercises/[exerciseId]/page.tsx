import { cacheLife } from "next/cache";
import { notFound } from "next/navigation";
import { Suspense } from "react";

import { exerciseSearchRepository } from "@/features/exercise/api/search-repository";
import { ExerciseDetail } from "@/features/exercise/ui/exercise-detail";

export const prefetch = "partial";

// The catalog rarely changes; metadata and content share this cached lookup.
async function getExerciseCached(exerciseId: string) {
  "use cache: private";
  cacheLife("hours");
  return exerciseSearchRepository.getById(exerciseId);
}

export async function generateMetadata({ params }: { params: Promise<{ exerciseId: string }> }) {
  const { exerciseId } = await params;
  const exercise = await getExerciseCached(exerciseId);
  return { title: exercise?.name ?? "Exercise" };
}

async function ExerciseDetailContent({ exerciseId }: { exerciseId: string }) {
  const exercise = await getExerciseCached(exerciseId);

  if (!exercise) {
    notFound();
  }

  return <ExerciseDetail exercise={exercise} />;
}

function ExerciseDetailSkeleton() {
  return (
    <div className="space-y-4 animate-pulse">
      <div className="h-12 w-3/4 bg-gray-300 rounded" />
      <div className="h-64 w-full bg-gray-300 rounded" />
      <div className="h-32 w-full bg-gray-300 rounded" />
    </div>
  );
}

async function ExerciseDetailAsync({ params }: { params: Promise<{ exerciseId: string }> }) {
  const { exerciseId } = await params;
  return <ExerciseDetailContent exerciseId={exerciseId} />;
}

const DETAIL_FALLBACK = <ExerciseDetailSkeleton />;

export default function ExerciseDetailPage({
  params,
}: {
  params: Promise<{ exerciseId: string }>;
}) {
  return (
    <Suspense fallback={DETAIL_FALLBACK}>
      <ExerciseDetailAsync params={params} />
    </Suspense>
  );
}
