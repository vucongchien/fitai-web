import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { Suspense } from "react";

import { ModelUsageView } from "@/features/admin/ui/model-usage-view";

export const metadata: Metadata = { title: "AI & Token" };

type UsagePageProps = { searchParams: Promise<{ module?: string | string[] }> };

export default async function AdminAIUsagePage({ searchParams }: UsagePageProps) {
  const t = await getTranslations("common.adminRest");
  return (
    <Suspense fallback={<p role="status">{t("loadingAiUsage")}</p>}>
      <UsageContent searchParams={searchParams} />
    </Suspense>
  );
}

async function UsageContent({ searchParams }: UsagePageProps) {
  const { module } = await searchParams;
  const initialModule = module === "nutrition" ? "nutrition" : "coaching";
  return <ModelUsageView key={initialModule} initialModule={initialModule} />;
}
