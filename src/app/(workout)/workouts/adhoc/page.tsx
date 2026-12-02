import { ArrowLeft } from "lucide-react";
import { createTranslator } from "next-intl";
import Link from "next/link";
import { Suspense } from "react";

import { getAdhocConfig } from "@/features/workout/server/workout-actions";
import { AdhocWorkoutBuilder } from "@/features/workout/ui/adhoc-workout-builder";
import { loadNamespaceMessages } from "@/shared/i18n/load-messages";
import { ScopedI18nProvider } from "@/shared/i18n/scoped-provider";
import { getLocalizedMetadata, getRequestLocale } from "@/shared/i18n/server";
import { BrandMark } from "@/shared/ui/brand-mark";
import { HeaderActions } from "@/shared/ui/header-actions";
import { PageTransition } from "@/shared/ui/page-transition";

export const generateMetadata = () => getLocalizedMetadata("adhocWorkout");

const NAV_BACK = ["nav-back"];

async function AdhocWorkoutContent() {
  const [config, locale] = await Promise.all([getAdhocConfig(), getRequestLocale()]);
  const messages = await loadNamespaceMessages(locale, ["live"]);
  const t = createTranslator({ locale, messages, namespace: "live" });

  return (
    <ScopedI18nProvider namespaces={["common", "live"]}>
      <header className="focused-header">
        <Link
          aria-label={t("meta.backToHome")}
          className="focused-header__back"
          href="/home"
          transitionTypes={NAV_BACK}
        >
          <ArrowLeft aria-hidden="true" size={20} />
        </Link>
        <BrandMark />
        <HeaderActions />
      </header>

      <div className="w-full max-w-[640px] mx-auto px-0 sm:px-4 pt-0 sm:pt-4 pb-8 sm:pb-12">
        <main className="w-full bg-white overflow-hidden shadow-none rounded-none border-0 sm:rounded-[24px] sm:border sm:border-neutral-300 p-5 sm:p-6 space-y-6">
          <AdhocWorkoutBuilder initialConfig={config} />
        </main>
      </div>
    </ScopedI18nProvider>
  );
}

export default function AdhocWorkoutPage() {
  return (
    <PageTransition className="min-h-screen bg-white sm:bg-canvas">
      <Suspense
        fallback={
          <div className="p-8 text-center text-sm text-[var(--color-text-muted)]">Loading...</div>
        }
      >
        <AdhocWorkoutContent />
      </Suspense>
    </PageTransition>
  );
}
