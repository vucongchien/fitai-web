"use server";

import { exerciseSearchRepository } from "@/features/exercise/api/search-repository";
import type { ExerciseFilters, ExercisePage } from "@/features/exercise/domain/exercise";

/** One page of matches starting at `offset`; the list asks for the next page as it scrolls. */
export async function searchExercisesServerAction(
  filters: ExerciseFilters,
  offset = 0,
): Promise<ExercisePage> {
  return exerciseSearchRepository.search(filters, { offset });
}
