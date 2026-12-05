import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";

import { AdminQueryProvider } from "@/features/admin/ui/admin-query-provider";
import { TrainingStatsView } from "@/features/admin/ui/training-stats-view";
import { I18nClientProvider } from "@/shared/i18n/client-provider";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("adminTraining");
  return { title: t("title") };
}

export default function AdminTrainingStatsPage() {
  return (
    <I18nClientProvider namespaces={["adminTraining"]}>
      <AdminQueryProvider>
        <TrainingStatsView />
      </AdminQueryProvider>
    </I18nClientProvider>
  );
}
