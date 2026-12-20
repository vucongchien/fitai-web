import "@/app/globals.css";
import { ArrowLeft, Award, Building2, Clock, ShieldAlert } from "lucide-react";
import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";

import { listMySponsoredPostsAction } from "@/features/partner/server/sponsored-actions";
import { PartnerLogoutButton } from "@/features/partner/ui/partner-logout-button";
import { SponsoredPostsPanel } from "@/features/partner/ui/sponsored-posts-panel";
import { getDisplayName } from "@/features/profile/server/get-display-name";
import { getAuthenticatedSession, isBrand } from "@/shared/auth/session";
import { I18nClientProvider } from "@/shared/i18n/client-provider";
import { PARTNER_APPROVED_HREF } from "@/shared/routing/partner";
import { BrandMark } from "@/shared/ui/brand-mark";

export const metadata: Metadata = {
  title: "FITAI Partner Dashboard",
  description: "Brand Partner workspace on the FITAI platform.",
  robots: {
    index: false,
    follow: false,
  },
};

async function PartnerDashboardSkeleton() {
  const t = await getTranslations("common.partnerDashboard");
  return (
    <div className="min-h-screen bg-[var(--color-canvas)] flex items-center justify-center text-sm text-[var(--color-text-muted)]">
      {t("verifying")}
    </div>
  );
}

async function PartnerDashboardGate() {
  const t = await getTranslations("common.partnerDashboard");
  const [session, isBrandAccount, displayName] = await Promise.all([
    getAuthenticatedSession(),
    isBrand(),
    getDisplayName(),
  ]);

  if (!session.accessToken) {
    redirect("/partner/login");
  }

  if (!isBrandAccount) {
    return (
      <div className="min-h-screen bg-[var(--color-canvas)] text-[var(--color-text)] flex items-center justify-center p-6">
        <div className="max-w-md w-full rounded-[var(--radius-card)] border border-[var(--color-border)] bg-[var(--color-surface)] p-8 space-y-4 text-center">
          <div className="mx-auto size-12 rounded-full bg-[var(--color-danger)]/10 text-[var(--color-danger)] flex items-center justify-center">
            <ShieldAlert className="size-6" />
          </div>
          <h1 className="text-xl font-bold font-display">{t("accessRequired")}</h1>
          <p className="text-sm text-[var(--color-text-muted)]">
            {t("noPermission", { email: displayName || "Member", role: session.role || "USER" })}
          </p>
          <div className="flex flex-col gap-2 pt-2">
            <Link
              href="/partner#register"
              className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-[var(--radius-input)] bg-[var(--color-action)] text-[var(--color-action-contrast)] text-sm font-semibold hover:opacity-90 transition-opacity"
            >
              {t("applyPartner")}
            </Link>
            <Link
              href={PARTNER_APPROVED_HREF}
              prefetch={false}
              className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-[var(--radius-input)] border border-[var(--color-border)] text-sm font-semibold hover:bg-[var(--color-surface-subtle)] transition-colors"
            >
              {t("alreadyApproved")}
            </Link>
            <Link
              href="/partner"
              className="inline-flex items-center justify-center gap-2 px-4 py-2 rounded-[var(--radius-input)] text-sm text-[var(--color-text-muted)] hover:text-[var(--color-text)]"
            >
              <ArrowLeft className="size-4" />
              {t("backPortal")}
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const sponsoredPosts = await listMySponsoredPostsAction();
  const upcomingModules = [
    {
      icon: Award,
      title: "FitCoins Voucher Rewards",
      description: "Issue discount codes and rewards redeemable with member FitCoins.",
    },
  ];

  return (
    <div className="min-h-screen bg-[var(--color-canvas)] text-[var(--color-text)] font-sans antialiased">
      <header className="h-16 border-b border-[var(--color-border)] bg-[var(--color-surface)] px-6 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <BrandMark href="/partner" />
          <span className="px-2.5 py-0.5 rounded-full bg-[var(--color-action-soft)] text-[var(--color-action)] text-xs font-bold">
            {t("title")}
          </span>
        </div>
        <div className="flex items-center gap-3">
          <span className="text-xs font-semibold text-[var(--color-text-muted)]">
            {displayName || "Brand Partner"}
          </span>
          <Link
            href="/partner"
            className="text-xs font-medium text-[var(--color-action)] hover:underline"
          >
            {t("overview")}
          </Link>
          <PartnerLogoutButton />
        </div>
      </header>

      <main className="max-w-5xl mx-auto px-6 py-10 space-y-8">
        <div className="rounded-[var(--radius-card)] border border-[var(--color-border)] bg-[var(--color-surface)] p-6 flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <div className="size-12 rounded-[var(--radius-input)] bg-[var(--color-action-soft)] text-[var(--color-action)] flex items-center justify-center">
              <Building2 className="size-6" />
            </div>
            <div>
              <h1 className="text-xl font-bold font-display">
                {t("welcome")} {displayName || "Brand Partner"}
              </h1>
              <p className="text-sm text-[var(--color-text-muted)]">
                {t("accountStatus")}{" "}
                <span className="text-[var(--color-recovery)] font-semibold">
                  {t("verifiedPartner")}
                </span>
              </p>
            </div>
          </div>
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[var(--color-recovery)]/15 text-[var(--color-recovery)] text-xs font-semibold w-fit">
            {t("roleBrand")}
          </span>
        </div>

        <SponsoredPostsPanel initialItems={sponsoredPosts} />

        <section className="space-y-4">
          <h2 className="text-lg font-bold font-display">{t("comingSoon")}</h2>
          <div className="grid gap-4 md:grid-cols-2">
            {upcomingModules.map((mod) => {
              const Icon = mod.icon;
              return (
                <div
                  key={mod.title}
                  className="rounded-[var(--radius-card)] border border-dashed border-[var(--color-border)] bg-[var(--color-surface-subtle)]/50 p-6 space-y-3"
                >
                  <div className="flex items-center justify-between">
                    <div className="size-10 rounded-[var(--radius-input)] bg-[var(--color-surface)] border border-[var(--color-border)] text-[var(--color-text-muted)] flex items-center justify-center">
                      <Icon className="size-5" />
                    </div>
                    <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-[var(--color-surface)] border border-[var(--color-border)] text-[var(--color-text-muted)] text-[11px] font-semibold">
                      <Clock className="size-3" />
                      {t("comingSoonTitle")}
                    </span>
                  </div>
                  <h3 className="text-base font-bold font-display">{mod.title}</h3>
                  <p className="text-sm text-[var(--color-text-muted)]">{mod.description}</p>
                </div>
              );
            })}
          </div>
        </section>
      </main>
    </div>
  );
}

export default function PartnerDashboardPage() {
  return (
    <I18nClientProvider namespaces={["social"]}>
      <Suspense fallback={<PartnerDashboardSkeleton />}>
        <PartnerDashboardGate />
      </Suspense>
    </I18nClientProvider>
  );
}
