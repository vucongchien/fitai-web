import { ArrowDown } from "lucide-react";
import type { Metadata } from "next";
import { createTranslator } from "next-intl";
import { Suspense } from "react";

import { AuthPanel } from "@/features/auth/ui/auth-panel";
import { LanguageTogglePill } from "@/shared/i18n/language-toggle-pill";
import { loadNamespaceMessages } from "@/shared/i18n/load-messages";
import { ScopedI18nProvider } from "@/shared/i18n/scoped-provider";
import { getRequestLocale } from "@/shared/i18n/server";
import { BrandMark } from "@/shared/ui/brand-mark";
import { PageTransition } from "@/shared/ui/page-transition";
import { TripleLane } from "@/shared/ui/triple-lane";

export const metadata: Metadata = {
  title: "Sign in",
  description:
    "Sign in to FITAI with Google or Facebook to start onboarding and get your four-week adaptive workout roadmap.",
  alternates: {
    canonical: "/login",
  },
};

const LOGIN_FALLBACK = (
  <PageTransition className="login-page">
    <header className="login-header">
      <BrandMark href="/login" />
    </header>
    <main className="login-main">
      <div
        aria-busy="true"
        className="skeleton-box h-72 w-full rounded-[14px] bg-[var(--color-surface-subtle)]"
      />
    </main>
  </PageTransition>
);

async function LoginContent() {
  const locale = await getRequestLocale();
  const messages = await loadNamespaceMessages(locale, ["auth"]);
  const t = createTranslator({ locale, messages, namespace: "auth" });

  return (
    <PageTransition className="login-page">
      <header className="login-header">
        <BrandMark href="/login" />
        <div className="flex items-center gap-3">
          <span className="hidden sm:inline text-[0.76rem] font-bold tracking-[0.06em] text-[var(--color-text-muted)]">
            {t("page.tagline")}
          </span>
          <LanguageTogglePill />
        </div>
      </header>

      <main className="login-main">
        <section className="login-thesis">
          <div>
            <h1>{t("page.headline")}</h1>
            <p>{t("page.subheadline")}</p>
          </div>
          <TripleLane labelled />
          <span aria-hidden="true" className="login-scroll-cue">
            <ArrowDown size={17} />
          </span>
        </section>

        <section aria-labelledby="sign-in-title" className="login-form-panel">
          <AuthPanel />
          <p className="login-terms">{t("page.terms")}</p>
        </section>
      </main>
    </PageTransition>
  );
}

export default function LoginPage() {
  return (
    <Suspense fallback={LOGIN_FALLBACK}>
      <ScopedI18nProvider namespaces={["common", "auth"]}>
        <LoginContent />
      </ScopedI18nProvider>
    </Suspense>
  );
}
