import "@/app/globals.css";
import { ArrowDown } from "lucide-react";
import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { redirect } from "next/navigation";
import { Suspense } from "react";

import { AuthPanel } from "@/features/auth/ui/auth-panel";
import { getAuthenticatedUserId } from "@/shared/auth/session";
import { safeInternalRedirect } from "@/shared/auth/solo-invite-redirect";
import { I18nClientProvider } from "@/shared/i18n/client-provider";
import { LocaleToggle } from "@/shared/i18n/locale-toggle";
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

type LoginPageProps = { searchParams: Promise<{ redirect?: string | string[] }> };

async function InviteAwareAuthPanel({ searchParams }: LoginPageProps) {
  const [userId, { redirect: redirectTo }] = await Promise.all([
    getAuthenticatedUserId(),
    searchParams,
  ]);
  const destination = safeInternalRedirect(redirectTo);
  if (userId) {
    redirect(destination ?? "/home");
  }
  return <AuthPanel destination={destination} />;
}

export default async function LoginPage({ searchParams }: LoginPageProps) {
  const t = await getTranslations("auth.page");
  return (
    <I18nClientProvider namespaces={["auth"]}>
      <PageTransition className="login-page">
        <header className="login-header">
          <BrandMark href="/login" />
          <div className="flex items-center gap-3">
            <span>{t("tagline")}</span>
            <LocaleToggle />
          </div>
        </header>

        <main className="login-main">
          <section className="login-thesis">
            <div>
              <h1>{t("headline")}</h1>
              <p>{t("subheadline")}</p>
            </div>
            <TripleLane labelled />
            <span aria-hidden="true" className="login-scroll-cue">
              <ArrowDown size={17} />
            </span>
          </section>

          <section aria-labelledby="sign-in-title" className="login-form-panel">
            <Suspense fallback={<p role="status">{t("loading")}</p>}>
              <InviteAwareAuthPanel searchParams={searchParams} />
            </Suspense>
            <p className="login-terms">{t("terms")}</p>
          </section>
        </main>
      </PageTransition>
    </I18nClientProvider>
  );
}
