import { ArrowDown } from "lucide-react";
import type { Metadata } from "next";
import { Suspense } from "react";

import { AuthPanel } from "@/features/auth/ui/auth-panel";
import { safeInternalRedirect } from "@/shared/auth/solo-invite-redirect";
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
  const { redirect } = await searchParams;
  return <AuthPanel destination={safeInternalRedirect(redirect)} />;
}

export default function LoginPage({ searchParams }: LoginPageProps) {
  return (
    <PageTransition className="login-page">
      <header className="login-header">
        <BrandMark href="/login" />
        <div className="flex items-center gap-3">
          <span>Training, made clear</span>
          <LocaleToggle />
        </div>
      </header>

      <main className="login-main">
        <section className="login-thesis">
          <div>
            <h1>Know what to train next.</h1>
            <p>
              A four-week route that fits your time, your equipment, and how your body responds.
            </p>
          </div>
          <TripleLane labelled />
          <span aria-hidden="true" className="login-scroll-cue">
            <ArrowDown size={17} />
          </span>
        </section>

        <section aria-labelledby="sign-in-title" className="login-form-panel">
          <Suspense fallback={<p role="status">Loading sign in…</p>}>
            <InviteAwareAuthPanel searchParams={searchParams} />
          </Suspense>
          <p className="login-terms">
            By continuing, you agree to use FITAI as fitness guidance, not medical advice.
          </p>
        </section>
      </main>
    </PageTransition>
  );
}
