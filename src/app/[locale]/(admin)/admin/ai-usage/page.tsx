import type { Metadata } from "next";
import { Suspense } from "react";

import { ModelUsageView } from "@/features/admin/ui/model-usage-view";

export const metadata: Metadata = { title: "AI & Token" };

type UsagePageProps = { searchParams: Promise<{ module?: string | string[] }> };

export default function AdminAIUsagePage({ searchParams }: UsagePageProps) {
  return (
    <Suspense fallback={<p role="status">Đang tải trang AI &amp; Token…</p>}>
      <UsageContent searchParams={searchParams} />
    </Suspense>
  );
}

async function UsageContent({ searchParams }: UsagePageProps) {
  const { module } = await searchParams;
  const initialModule = module === "nutrition" ? "nutrition" : "coaching";
  return <ModelUsageView key={initialModule} initialModule={initialModule} />;
}
