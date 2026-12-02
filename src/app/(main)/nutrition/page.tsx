import { createTranslator, type AbstractIntlMessages } from "next-intl";
import { Suspense } from "react";

import { getNutritionPageData } from "@/features/nutrition/server/get-nutrition-page-data";
import { NutritionView } from "@/features/nutrition/ui/nutrition-view";
import { loadNamespaceMessages } from "@/shared/i18n/load-messages";
import { ScopedI18nProvider } from "@/shared/i18n/scoped-provider";
import { getLocalizedMetadata, getRequestLocale } from "@/shared/i18n/server";
import { PageTransition } from "@/shared/ui/page-transition";

export const generateMetadata = () => getLocalizedMetadata("nutrition");

async function NutritionHeader() {
  const locale = await getRequestLocale();
  const messages = await loadNamespaceMessages(locale, ["nutrition"]);
  const t = createTranslator({
    locale,
    messages: messages as AbstractIntlMessages,
    namespace: "nutrition",
  });

  return (
    <div>
      <h1>{t("title")}</h1>
      <p>{t("subtitle")}</p>
    </div>
  );
}

async function NutritionContent() {
  const [data, locale] = await Promise.all([getNutritionPageData(), getRequestLocale()]);
  const messages = await loadNamespaceMessages(locale, ["nutrition"]);

  return (
    <ScopedI18nProvider namespaces={["common", "nutrition"]}>
      <NutritionView data={data} locale={locale} messages={messages} />
    </ScopedI18nProvider>
  );
}

function NutritionSkeleton() {
  return (
    <div aria-busy="true" aria-label="Loading nutrition data" className="nutrition-skeleton">
      <div className="nutrition-skeleton__dial" />
      <div className="nutrition-skeleton__line" />
    </div>
  );
}

const HEADER_FALLBACK = (
  <div>
    <h1>Nutrition</h1>
    <p>&nbsp;</p>
  </div>
);
const NUTRITION_FALLBACK = <NutritionSkeleton />;

export default function NutritionPage() {
  return (
    <PageTransition className="w-full">
      {/* Static shell: heading paints immediately while the summary resolves. */}
      <header className="page-heading px-5 sm:px-6 pt-6 pb-2">
        <Suspense fallback={HEADER_FALLBACK}>
          <NutritionHeader />
        </Suspense>
      </header>

      <div className="px-5 sm:px-6 pb-8 bg-white">
        <Suspense fallback={NUTRITION_FALLBACK}>
          <NutritionContent />
        </Suspense>
      </div>
    </PageTransition>
  );
}
