import { Suspense } from "react";

import { ThreadDetailShell } from "@/features/social/ui/thread-detail-shell";
import { ThreadPageSkeleton } from "@/features/social/ui/thread-skeleton";
import { ScopedI18nProvider } from "@/shared/i18n/scoped-provider";
import { getLocalizedMetadata } from "@/shared/i18n/server";
import { PageTransition } from "@/shared/ui/page-transition";

export const instant = false;
export const generateMetadata = () => getLocalizedMetadata("thread");

const THREAD_FALLBACK = <ThreadPageSkeleton />;

export default function ThreadPage() {
  return (
    <PageTransition className="min-h-screen bg-white sm:bg-neutral-50/50 px-0 sm:px-4 pt-3 pb-6">
      <Suspense fallback={THREAD_FALLBACK}>
        <ScopedI18nProvider namespaces={["common", "social"]}>
          <ThreadDetailShell />
        </ScopedI18nProvider>
      </Suspense>
    </PageTransition>
  );
}
