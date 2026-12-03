import { cacheLife } from "next/cache";
import { Suspense } from "react";

import { getNutritionPageData } from "@/features/nutrition/server/get-nutrition-page-data";
import { NutritionView } from "@/features/nutrition/ui/nutrition-view";
import { PageTransition } from "@/shared/ui/page-transition";

export const metadata = { title: "Nutrition" };
export const prefetch = "partial";

// Private per-session cache with a 5-minute stale, so the App Shell prefetch carries it.
// revalidatePath / router.refresh() still render it fresh on the server.
async function loadNutritionPageData() {
  "use cache: private";
  cacheLife("minutes");
  return getNutritionPageData();
}

async function NutritionContent() {
  const data = await loadNutritionPageData();
  return <NutritionView data={data} />;
}

function NutritionSkeleton() {
  return (
    <div aria-busy="true" aria-label="Loading nutrition data" className="nutrition-skeleton">
      <div className="nutrition-skeleton__dial" />
      <div className="nutrition-skeleton__line" />
    </div>
  );
}

const NUTRITION_FALLBACK = <NutritionSkeleton />;

export default function NutritionPage() {
  return (
    <PageTransition className="w-full">
      {/* Static shell: heading paints immediately while the summary resolves. */}
      <header className="page-heading px-5 sm:px-6 pt-6 pb-2">
        <div>
          <h1>Nutrition</h1>
          <p>Today&rsquo;s meals, measured against the plan.</p>
        </div>
      </header>

      <div className="px-5 sm:px-6 pb-8 bg-white">
        <Suspense fallback={NUTRITION_FALLBACK}>
          <NutritionContent />
        </Suspense>
      </div>
    </PageTransition>
  );
}
