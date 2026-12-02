import { connection } from "next/server";
import { Suspense } from "react";

import { exerciseSearchRepository } from "@/features/exercise/api/search-repository";
import { parseFilterParams } from "@/features/exercise/domain/exercise";
import { SearchExperience } from "@/features/exercise/ui/search-experience";
import { ScopedI18nProvider } from "@/shared/i18n/scoped-provider";
import { getLocalizedMetadata } from "@/shared/i18n/server";

export const generateMetadata = () => getLocalizedMetadata("search");
export const instant = false;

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

async function SearchContent({ searchParams }: { searchParams?: SearchParams }) {
  await connection();
  const rawParams = searchParams ? await searchParams : {};
  const exercises = await exerciseSearchRepository.search(
    parseFilterParams(toUrlSearchParams(rawParams)),
  );

  return (
    <ScopedI18nProvider namespaces={["common", "workout"]}>
      <SearchExperience initialExercises={exercises} />
    </ScopedI18nProvider>
  );
}

export default function SearchPage({ searchParams }: { searchParams?: SearchParams }) {
  return (
    <Suspense fallback={null}>
      <SearchContent searchParams={searchParams} />
    </Suspense>
  );
}
