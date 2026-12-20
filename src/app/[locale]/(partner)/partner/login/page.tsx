import "@/app/globals.css";
import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import Link from "next/link";
import { Suspense } from "react";

import { AuthPanel } from "@/features/auth/ui/auth-panel";
import { I18nClientProvider } from "@/shared/i18n/client-provider";
import { BrandMark } from "@/shared/ui/brand-mark";

export const metadata: Metadata = {
  title: "Partner sign in",
  description: "Sign in to the FITAI Partner Portal.",
  robots: { index: false, follow: false },
};

type PartnerLoginProps = {
  searchParams: Promise<{ next?: string | string[] }>;
};

async function PartnerAuthPanel({ searchParams }: PartnerLoginProps) {
  const { next } = await searchParams;
  return <AuthPanel destination={next === "apply" ? "/partner#register" : "/partner/dashboard"} />;
}

export default async function PartnerLoginPage({ searchParams }: PartnerLoginProps) {
  const t = await getTranslations("auth.partnerLogin");
  return (
    <div className="min-h-screen bg-[var(--color-canvas)] text-[var(--color-text)]">
      <header className="border-b border-[var(--color-border)] bg-[var(--color-surface)]">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-5 sm:px-6">
          <BrandMark href="/partner" />
          <Link
            className="text-sm font-semibold text-[var(--color-action)] underline-offset-4 hover:underline"
            href="/partner"
          >
            {t("backToPortal")}
          </Link>
        </div>
      </header>
      <main className="mx-auto w-full max-w-lg px-4 py-8 sm:px-6 sm:py-14">
        <div className="rounded-[var(--radius-surface)] border border-[var(--color-border)] bg-[var(--color-surface)] p-5 sm:p-8">
          <h1 className="font-display text-[clamp(1.6rem,5vw,2rem)] leading-tight font-bold tracking-tight">
            {t("title")}
          </h1>
          <p className="mt-2 mb-6 text-sm text-[var(--color-text-muted)]">{t("subtitle")}</p>
          <section aria-label={t("accountAria")}>
            <I18nClientProvider namespaces={["auth"]}>
              <Suspense fallback={<p role="status">{t("loadingOptions")}</p>}>
                <PartnerAuthPanel searchParams={searchParams} />
              </Suspense>
            </I18nClientProvider>
          </section>
        </div>
        <p className="mt-5 text-center text-sm text-[var(--color-text-muted)]">
          {t("newToPortal")}{" "}
          <Link
            className="font-semibold text-[var(--color-action)] underline underline-offset-4"
            href="/partner#register"
          >
            {t("applyLink")}
          </Link>
        </p>
      </main>
    </div>
  );
}
