import type { Metadata } from "next";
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

export default function PartnerLoginPage({ searchParams }: PartnerLoginProps) {
  return (
    <div className="min-h-screen bg-[var(--color-canvas)] text-[var(--color-text)]">
      <header className="border-b border-[var(--color-border)] bg-[var(--color-surface)]">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-5 sm:px-6">
          <BrandMark href="/partner" />
          <Link
            className="text-sm font-semibold text-[var(--color-action)] underline-offset-4 hover:underline"
            href="/partner"
          >
            Back to Partner Portal
          </Link>
        </div>
      </header>
      <main className="mx-auto w-full max-w-lg px-4 py-8 sm:px-6 sm:py-14">
        <div className="rounded-[var(--radius-surface)] border border-[var(--color-border)] bg-[var(--color-surface)] p-5 sm:p-8">
          <h1 className="font-display text-[clamp(1.6rem,5vw,2rem)] leading-tight font-bold tracking-tight">
            Brand Partner sign-in
          </h1>
          <p className="mt-2 mb-6 text-sm text-[var(--color-text-muted)]">
            Use your FITAI account to access your dashboard or apply to become a partner.
          </p>
          <section aria-label="FITAI account">
            <I18nClientProvider namespaces={["auth"]}>
              <Suspense fallback={<p role="status">Loading sign-in options…</p>}>
                <PartnerAuthPanel searchParams={searchParams} />
              </Suspense>
            </I18nClientProvider>
          </section>
        </div>
        <p className="mt-5 text-center text-sm text-[var(--color-text-muted)]">
          New to the portal?{" "}
          <Link
            className="font-semibold text-[var(--color-action)] underline underline-offset-4"
            href="/partner#register"
          >
            Apply as a Brand Partner
          </Link>
        </p>
      </main>
    </div>
  );
}
