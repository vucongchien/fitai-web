import type { Metadata } from "next";
import { createTranslator } from "next-intl";
import Link from "next/link";
import { Suspense } from "react";

import { AuthPanel } from "@/features/auth/ui/auth-panel";
import { LanguageTogglePill } from "@/shared/i18n/language-toggle-pill";
import { loadNamespaceMessages } from "@/shared/i18n/load-messages";
import { ScopedI18nProvider } from "@/shared/i18n/scoped-provider";
import { getLocalizedMetadata, getRequestLocale } from "@/shared/i18n/server";
import { BrandMark } from "@/shared/ui/brand-mark";

export async function generateMetadata(): Promise<Metadata> {
  const base = await getLocalizedMetadata("partnerLogin");
  return {
    ...base,
    robots: { index: false, follow: false },
  };
}

type PartnerLoginProps = {
  searchParams: Promise<{ next?: string | string[] }>;
};

async function PartnerLoginContent({ searchParams }: PartnerLoginProps) {
  const [locale, { next }] = await Promise.all([getRequestLocale(), searchParams]);
  const messages = await loadNamespaceMessages(locale, ["auth"]);
  const t = createTranslator({
    locale,
    messages,
    namespace: "auth",
  }) as (key: string) => string;

  return (
    <div className="min-h-screen bg-[var(--color-canvas)] text-[var(--color-text)]">
      <header className="border-b border-[var(--color-border)] bg-[var(--color-surface)]">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-5 sm:px-6">
          <BrandMark href="/partner" />
          <div className="flex items-center gap-3">
            <LanguageTogglePill />
            <Link
              className="text-sm font-semibold text-[var(--color-action)] underline-offset-4 hover:underline whitespace-nowrap"
              href="/partner"
            >
              {t("partnerLogin.backToPortal")}
            </Link>
          </div>
        </div>
      </header>
      <main className="mx-auto w-full max-w-lg px-4 py-8 sm:px-6 sm:py-14">
        <div className="rounded-[var(--radius-surface)] border border-[var(--color-border)] bg-[var(--color-surface)] p-5 sm:p-8">
          <h1 className="font-display text-[clamp(1.6rem,5vw,2rem)] leading-tight font-bold tracking-tight">
            {t("partnerLogin.title")}
          </h1>
          <p className="mt-2 mb-6 text-sm text-[var(--color-text-muted)]">
            {t("partnerLogin.subtitle")}
          </p>
          <section aria-label={t("partnerLogin.accountAria")}>
            <AuthPanel
              destination={next === "apply" ? "/partner#register" : "/partner/dashboard"}
            />
          </section>
        </div>
        <p className="mt-5 text-center text-sm text-[var(--color-text-muted)]">
          {t("partnerLogin.newToPortal")}{" "}
          <Link
            className="font-semibold text-[var(--color-action)] underline underline-offset-4"
            href="/partner#register"
          >
            {t("partnerLogin.applyLink")}
          </Link>
        </p>
      </main>
    </div>
  );
}

export default function PartnerLoginPage({ searchParams }: PartnerLoginProps) {
  return (
    <Suspense fallback={null}>
      <ScopedI18nProvider namespaces={["common", "auth"]}>
        <PartnerLoginContent searchParams={searchParams} />
      </ScopedI18nProvider>
    </Suspense>
  );
}
