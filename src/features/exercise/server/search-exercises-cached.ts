import "server-only";
import { cacheLife } from "next/cache";

import { exerciseSearchRepository } from "@/features/exercise/api/search-repository";
import type { ExerciseFilters, ExerciseSummary } from "@/features/exercise/domain/exercise";

// Private: the search reads the session cookie. A stale of 5 minutes ("hours") lets a
// <Link prefetch> resolve the results ahead of the click and reuse them when switching back.
export async function searchExercisesCached(filters: ExerciseFilters): Promise<ExerciseSummary[]> {
  "use cache: private";
  cacheLife("hours");
  return exerciseSearchRepository.search(filters);
}
