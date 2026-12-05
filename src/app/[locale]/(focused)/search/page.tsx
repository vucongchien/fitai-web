import { Suspense } from "react";

import { parseFilterParams } from "@/features/exercise/domain/exercise";
import { searchExercisesCached } from "@/features/exercise/server/search-exercises-cached";
import { SearchExperience } from "@/features/exercise/ui/search-experience";
import { SearchSkeleton } from "@/features/exercise/ui/search-skeleton";
import { I18nClientProvider } from "@/shared/i18n/client-provider";

export const metadata = { title: "Search" };
export const prefetch = "partial";

type SearchParams = Promise<{ [key: string]: string | string[] | undefined }>;

function toUrlSearchParams(raw: Awaited<SearchParams>): URLSearchParams {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(raw)) {
    for (const entry of Array.isArray(value) ? value : value ? [value] : []) {
      params.append(key, entry);
    }
  }
  return params;
}

async function SearchResults({ searchParams }: { searchParams?: SearchParams }) {
  const rawParams = searchParams ? await searchParams : {};
  const exercises = await searchExercisesCached(parseFilterParams(toUrlSearchParams(rawParams)));

  return (
    <I18nClientProvider namespaces={["workout"]}>
      <SearchExperience initialExercises={exercises} />
    </I18nClientProvider>
  );
}

/** The shell paints at once; only the results wait on the exercise service. */
export default function SearchPage({ searchParams }: { searchParams?: SearchParams }) {
  return (
    <Suspense fallback={<SearchSkeleton />}>
      <SearchResults searchParams={searchParams} />
    </Suspense>
  );
}
