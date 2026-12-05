import type { Metadata } from "next";

import { CoachingModelUsageView } from "@/features/admin/ui/coaching-model-usage-view";

export const metadata: Metadata = { title: "AI & Token" };

export default function AdminAIUsagePage() {
  return <CoachingModelUsageView />;
}
