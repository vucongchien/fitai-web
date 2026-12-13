import { ArrowLeft, Coffee, Moon, Sun, Sunrise } from "lucide-react";
import { getTranslations } from "next-intl/server";
import { cacheLife } from "next/cache";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";

import { getMealDetailData } from "@/features/nutrition/server/get-meal-detail-data";
import { MealDetailView } from "@/features/nutrition/ui/meal-detail-view";
import type { MealSlot } from "@/shared/api/bff/aggregate/nutrition-daily";
import { I18nClientProvider } from "@/shared/i18n/client-provider";
import { PageTransition } from "@/shared/ui/page-transition";

/** Map slug to corresponding wire slot. */
const SLOT_BY_SLUG: Record<string, MealSlot> = {
  breakfast: "breakfast",
  dinner: "dinner",
  lunch: "lunch",
  snack: "snack",
  "snack-afternoon": "snack",
  "snack-morning": "snack",
  snacks: "snack",
};

export const prefetch = "partial";

// Private per-session cache with a 5-minute stale, so the App Shell prefetch carries it.
async function loadMealDetailData(slot: MealSlot) {
  "use cache: private";
  cacheLife("minutes");
  return getMealDetailData(slot);
}

export function generateStaticParams() {
  return Object.keys(SLOT_BY_SLUG).map((slot) => ({ slot }));
}

export async function generateMetadata({ params }: { params: Promise<{ slot: string }> }) {
  const [{ slot }, t] = await Promise.all([params, getTranslations("nutrition")]);
  const resolved = SLOT_BY_SLUG[slot];
  if (!resolved) {
    return { title: t("mealDetailTitle") };
  }
  return { title: t("slotPageTitle", { slot: t(`slots.${resolved}`) }) };
}

async function MealContent({ paramsPromise }: { paramsPromise: Promise<{ slot: string }> }) {
  const { slot } = await paramsPromise;
  const resolved = SLOT_BY_SLUG[slot];
  if (!resolved) {
    notFound();
  }

  const data = await loadMealDetailData(resolved);
  return <MealDetailView data={data} />;
}

function MealSkeleton({ label }: { label: string }) {
  return (
    <div aria-busy="true" aria-label={label} className="nutrition-skeleton">
      <div className="nutrition-skeleton__dial" />
      <div className="nutrition-skeleton__line" />
    </div>
  );
}

const SLOT_TABS: readonly { slot: MealSlot; Icon: typeof Sunrise }[] = [
  { slot: "breakfast", Icon: Sunrise },
  { slot: "lunch", Icon: Sun },
  { slot: "dinner", Icon: Moon },
  { slot: "snack", Icon: Coffee },
];

async function MealHeading({ paramsPromise }: { paramsPromise: Promise<{ slot: string }> }) {
  const [{ slot }, t] = await Promise.all([paramsPromise, getTranslations("nutrition")]);
  const resolved = SLOT_BY_SLUG[slot];
  if (!resolved) {
    return <h1>{t("meal")}</h1>;
  }

  return (
    <div className="space-y-3">
      <Link className="meal-back-link" href="/nutrition">
        <ArrowLeft aria-hidden="true" size={15} />
        <span>{t("detail.backToNutrition")}</span>
      </Link>
      <h1>{t(`slots.${resolved}`)}</h1>
      <nav aria-label={t("todayMeals.title")} className="meal-slot-nav">
        {SLOT_TABS.map(({ slot: tab, Icon }) => {
          const active = tab === resolved;
          return (
            <Link
              aria-current={active ? "page" : undefined}
              className="meal-slot-nav__pill"
              data-active={active || undefined}
              href={`/nutrition/${tab}`}
              key={tab}
              prefetch={true}
            >
              <Icon aria-hidden="true" size={14} />
              <span>{t(`slots.${tab}`)}</span>
            </Link>
          );
        })}
      </nav>
    </div>
  );
}

/** Forward params promise to Suspense children to prevent route blocking. */
export default async function MealDetailPage({ params }: { params: Promise<{ slot: string }> }) {
  const t = await getTranslations("nutrition");
  return (
    <I18nClientProvider namespaces={["nutrition", "home"]}>
      <PageTransition className="w-full">
        <header className="page-heading px-5 sm:px-6 pt-6 pb-2">
          <div>
            <Suspense fallback={<h1>{t("meal")}</h1>}>
              <MealHeading paramsPromise={params} />
            </Suspense>
          </div>
        </header>

        <div className="px-5 sm:px-6 pb-8 bg-white">
          <Suspense fallback={<MealSkeleton label={t("loadingMeal")} />}>
            <MealContent paramsPromise={params} />
          </Suspense>
        </div>
      </PageTransition>
    </I18nClientProvider>
  );
}
