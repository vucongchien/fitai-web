import { createTranslator, type AbstractIntlMessages } from "next-intl";
import { Suspense } from "react";

import { getSchedulePageData } from "@/features/roadmap/server/get-schedule-page-data";
import { ScheduleView } from "@/features/roadmap/ui/schedule-view";
import { loadNamespaceMessages } from "@/shared/i18n/load-messages";
import { ScopedI18nProvider } from "@/shared/i18n/scoped-provider";
import { getLocalizedMetadata, getRequestLocale } from "@/shared/i18n/server";
import { LaneSkeleton } from "@/shared/ui/lane-skeleton";
import { PageTransition } from "@/shared/ui/page-transition";

export const generateMetadata = () => getLocalizedMetadata("schedule");

async function ScheduleHeader() {
  const locale = await getRequestLocale();
  const messages = await loadNamespaceMessages(locale, ["workout"]);
  const t = createTranslator({
    locale,
    messages: messages as AbstractIntlMessages,
    namespace: "workout",
  });

  return (
    <header className="page-heading px-5 sm:px-6 pt-6 pb-2">
      <div>
        <h1>{t("schedule.title")}</h1>
        <p>{t("schedule.subtitle")}</p>
      </div>
    </header>
  );
}

async function ScheduleContent() {
  const data = await getSchedulePageData();
  return <ScheduleView data={data} />;
}

const SCHEDULE_FALLBACK = <LaneSkeleton />;
const HEADER_FALLBACK = (
  <header className="page-heading px-5 sm:px-6 pt-6 pb-2">
    <div className="h-12 w-56 rounded-[var(--radius-input)] bg-[var(--color-surface-subtle)]" />
  </header>
);

export default function SchedulePage() {
  return (
    <PageTransition className="w-full">
      <Suspense fallback={HEADER_FALLBACK}>
        <ScheduleHeader />
      </Suspense>

      <div className="px-5 sm:px-6 pb-8 bg-white">
        <Suspense fallback={SCHEDULE_FALLBACK}>
          <ScopedI18nProvider namespaces={["common", "workout"]}>
            <ScheduleContent />
          </ScopedI18nProvider>
        </Suspense>
      </div>
    </PageTransition>
  );
}
