import { getTranslations } from "next-intl/server";

import { ThreadDetailShell } from "@/features/social/ui/thread-detail-shell";
import { I18nClientProvider } from "@/shared/i18n/client-provider";
import { PageTransition } from "@/shared/ui/page-transition";

export const instant = false;

export async function generateMetadata() {
  const meta = await getTranslations("common.meta");
  return { title: meta("thread") };
}

export default function ThreadPage() {
  return (
    <I18nClientProvider namespaces={["social"]}>
      <PageTransition className="min-h-screen bg-white sm:bg-neutral-50/50 px-0 sm:px-4 pt-3 pb-6">
        <ThreadDetailShell />
      </PageTransition>
    </I18nClientProvider>
  );
}
