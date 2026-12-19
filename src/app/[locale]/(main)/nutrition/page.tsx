import { getLocale, getTranslations } from "next-intl/server";
import { cacheLife } from "next/cache";
import { Suspense } from "react";

import { getNutritionPageData } from "@/features/nutrition/server/get-nutrition-page-data";
import { NutritionView } from "@/features/nutrition/ui/nutrition-view";
import { I18nClientProvider } from "@/shared/i18n/client-provider";
import { ProgressMascotPreload } from "@/shared/mascots/progress";
import { PageTransition } from "@/shared/ui/page-transition";

export async function generateMetadata() {
  const meta = await getTranslations("common.meta");
  return { title: meta("nutrition") };
}
export const prefetch = "partial";

// Private per-session cache with a 5-minute stale, so the App Shell prefetch carries it.
// revalidatePath / router.refresh() still render it fresh on the server.
async function loadNutritionPageData(locale: string) {
  "use cache: private";
  cacheLife("minutes");
  return getNutritionPageData(locale);
}

async function NutritionContent() {
  const data = await loadNutritionPageData((await getLocale()) === "vi" ? "vi-VN" : "en-GB");
  return <NutritionView data={data} />;
}

function NutritionSkeleton({ label }: { label: string }) {
  return (
    <div aria-busy="true" aria-label={label} className="nutrition-skeleton">
      <ProgressMascotPreload kind="nutrition" />
      <div className="nutrition-skeleton__dial" />
      <div className="nutrition-skeleton__line" />
    </div>
  );
}

export default async function NutritionPage() {
  const t = await getTranslations("nutrition");
  return (
    <I18nClientProvider namespaces={["home", "nutrition"]}>
      <PageTransition className="w-full">
        {/* Static shell: heading paints immediately while the summary resolves. */}
        <header className="page-heading px-5 sm:px-6 pt-6 pb-2">
          <div>
            <h1>{t("title")}</h1>
            <p>{t("subtitle")}</p>
          </div>
        </header>

        <div className="px-5 sm:px-6 pb-8 bg-white">
          <Suspense fallback={<NutritionSkeleton label={t("loading")} />}>
            <NutritionContent />
          </Suspense>
        </div>
      </PageTransition>
    </I18nClientProvider>
  );
}
