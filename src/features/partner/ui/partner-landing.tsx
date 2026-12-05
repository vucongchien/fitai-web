import {
  Activity,
  ArrowRight,
  Award,
  CheckCircle2,
  Clock,
  Cpu,
  Search,
  Sparkles,
  Swords,
  Users,
} from "lucide-react";
import { useTranslations } from "next-intl";
import Link from "next/link";

import { BrandRegisterForm } from "@/features/partner/ui/brand-register-form";
import { BrandMark } from "@/shared/ui/brand-mark";

export interface PartnerLandingProps {
  isAuthenticated: boolean;
  isBrandAccount: boolean;
  userName?: string;
}

const ECOSYSTEM_PILLARS = [
  { id: "aiCoach", icon: Cpu, badge: "live" },
  { id: "community", icon: Users, badge: "live" },
  { id: "gamification", icon: Swords, badge: "platformReady" },
] as const;

const PARTNER_ROADMAP = [
  { id: "sponsoredFeed", icon: Sparkles },
  { id: "voucherRewards", icon: Award },
  { id: "challengeSponsorships", icon: Activity },
] as const;

const ONBOARDING_STEPS = [
  { id: "profile", step: "01" },
  { id: "review", step: "02" },
  { id: "activation", step: "03" },
] as const;

export function PartnerLanding({ isAuthenticated, isBrandAccount, userName }: PartnerLandingProps) {
  const t = useTranslations("partner");
  return (
    <div className="min-h-screen bg-[var(--color-canvas)] text-[var(--color-text)] font-sans antialiased">
      {/* Header */}
      <header className="sticky top-0 z-30 border-b border-[var(--color-border)] bg-[var(--color-surface)]/90 backdrop-blur-md">
        <div className="max-w-6xl mx-auto px-6 h-16 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <BrandMark href="/partner" />
            <span className="px-2.5 py-0.5 rounded-full bg-[var(--color-action-soft)] text-[var(--color-action)] text-xs font-bold">
              {t("header.badge")}
            </span>
          </div>

          <div className="flex items-center gap-3">
            {isAuthenticated ? (
              <>
                <span className="hidden text-xs text-[var(--color-text-muted)] sm:inline">
                  {t.rich("header.signedInAs", {
                    name: userName || t("header.memberFallback"),
                    strong: (chunks) => (
                      <span className="font-semibold text-[var(--color-text)]">{chunks}</span>
                    ),
                  })}
                </span>
                <Link
                  href="/home"
                  className="text-xs font-semibold text-[var(--color-text-muted)] hover:text-[var(--color-text)]"
                >
                  {t("header.backToApp")}
                </Link>
              </>
            ) : (
              <Link
                href="/partner/login"
                className="text-xs font-semibold text-[var(--color-text-muted)] hover:text-[var(--color-text)]"
              >
                {t("header.signIn")}
              </Link>
            )}
            {isBrandAccount ? (
              <Link
                href="/partner/dashboard"
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-[var(--radius-input)] bg-[var(--color-action)] text-[var(--color-action-contrast)] text-xs font-semibold hover:opacity-90 transition-opacity"
              >
                {t("header.dashboard")}
                <ArrowRight className="size-3.5" />
              </Link>
            ) : (
              <a
                href="#register"
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-[var(--radius-input)] bg-[var(--color-action)] text-[var(--color-action-contrast)] text-xs font-semibold hover:opacity-90 transition-opacity"
              >
                {t("header.becomePartner")}
              </a>
            )}
          </div>
        </div>
      </header>

      <main className="max-w-6xl mx-auto px-6 py-12 md:py-16 space-y-20">
        {/* Hero */}
        <section className="space-y-6 max-w-3xl">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full border border-[var(--color-border)] bg-[var(--color-surface)] text-xs font-semibold text-[var(--color-text-muted)]">
            <Search className="size-3.5 text-[var(--color-action)]" />
            {t("hero.eyebrow")}
          </div>
          <h1 className="text-3xl md:text-5xl font-bold tracking-tight font-display leading-tight">
            {t.rich("hero.title", {
              brand: (chunks) => <span className="text-[var(--color-action)]">{chunks}</span>,
            })}
          </h1>
          <p className="text-base md:text-lg text-[var(--color-text-muted)] leading-relaxed">
            {t("hero.description")}
          </p>
          <div className="flex flex-wrap items-center gap-3 pt-2">
            <a
              href="#register"
              className="inline-flex items-center gap-2 px-5 py-3 rounded-[var(--radius-input)] bg-[var(--color-action)] text-[var(--color-action-contrast)] text-sm font-semibold hover:opacity-90 transition-opacity"
            >
              {isBrandAccount ? t("hero.viewStatus") : t("hero.apply")}
              <ArrowRight className="size-4" />
            </a>
            {isBrandAccount ? (
              <Link
                href="/partner/dashboard"
                className="inline-flex items-center gap-2 px-5 py-3 rounded-[var(--radius-input)] border border-[var(--color-border)] bg-[var(--color-surface)] text-sm font-semibold hover:bg-[var(--color-surface-subtle)] transition-colors"
              >
                {t("hero.openDashboard")}
              </Link>
            ) : !isAuthenticated ? (
              <Link
                href="/partner/login"
                className="inline-flex items-center gap-2 px-5 py-3 rounded-[var(--radius-input)] border border-[var(--color-border)] bg-[var(--color-surface)] text-sm font-semibold hover:bg-[var(--color-surface-subtle)] transition-colors"
              >
                {t("header.signIn")}
              </Link>
            ) : null}
          </div>
        </section>

        {/* Ecosystem Pillars (Live) */}
        <section className="space-y-6">
          <div className="space-y-1">
            <h2 className="text-2xl font-bold font-display">{t("ecosystem.title")}</h2>
            <p className="text-sm text-[var(--color-text-muted)]">{t("ecosystem.subtitle")}</p>
          </div>
          <div className="grid gap-5 md:grid-cols-3">
            {ECOSYSTEM_PILLARS.map((item) => {
              const Icon = item.icon;
              return (
                <div
                  key={item.id}
                  className="rounded-[var(--radius-card)] border border-[var(--color-border)] bg-[var(--color-surface)] p-6 space-y-3"
                >
                  <div className="flex items-center justify-between">
                    <div className="size-10 rounded-[var(--radius-input)] bg-[var(--color-action-soft)] text-[var(--color-action)] flex items-center justify-center">
                      <Icon className="size-5" />
                    </div>
                    <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-[var(--color-recovery)]/15 text-[var(--color-recovery)] text-[11px] font-semibold">
                      <CheckCircle2 className="size-3" />
                      {t(`ecosystem.badges.${item.badge}`)}
                    </span>
                  </div>
                  <h3 className="text-base font-bold font-display">
                    {t(`ecosystem.${item.id}.title`)}
                  </h3>
                  <p className="text-sm text-[var(--color-text-muted)] leading-relaxed">
                    {t(`ecosystem.${item.id}.description`)}
                  </p>
                </div>
              );
            })}
          </div>
        </section>

        {/* Roadmap (Coming Soon) */}
        <section className="space-y-6">
          <div className="space-y-1">
            <h2 className="text-2xl font-bold font-display">{t("roadmap.title")}</h2>
            <p className="text-sm text-[var(--color-text-muted)]">{t("roadmap.subtitle")}</p>
          </div>
          <div className="grid gap-5 md:grid-cols-3">
            {PARTNER_ROADMAP.map((item) => {
              const Icon = item.icon;
              return (
                <div
                  key={item.id}
                  className="rounded-[var(--radius-card)] border border-dashed border-[var(--color-border)] bg-[var(--color-surface-subtle)]/50 p-6 space-y-3"
                >
                  <div className="flex items-center justify-between">
                    <div className="size-10 rounded-[var(--radius-input)] bg-[var(--color-surface)] border border-[var(--color-border)] text-[var(--color-text-muted)] flex items-center justify-center">
                      <Icon className="size-5" />
                    </div>
                    <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-[var(--color-surface)] border border-[var(--color-border)] text-[var(--color-text-muted)] text-[11px] font-semibold">
                      <Clock className="size-3" />
                      {t("roadmap.comingSoon")}
                    </span>
                  </div>
                  <h3 className="text-base font-bold font-display">
                    {t(`roadmap.${item.id}.title`)}
                  </h3>
                  <p className="text-sm text-[var(--color-text-muted)] leading-relaxed">
                    {t(`roadmap.${item.id}.description`)}
                  </p>
                </div>
              );
            })}
          </div>
        </section>

        {/* 3-Step Onboarding */}
        <section className="space-y-6">
          <div className="space-y-1">
            <h2 className="text-2xl font-bold font-display">{t("onboarding.title")}</h2>
            <p className="text-sm text-[var(--color-text-muted)]">{t("onboarding.subtitle")}</p>
          </div>
          <div className="grid gap-5 md:grid-cols-3">
            {ONBOARDING_STEPS.map((item) => (
              <div
                key={item.id}
                className="rounded-[var(--radius-card)] border border-[var(--color-border)] bg-[var(--color-surface)] p-6 space-y-2"
              >
                <span className="text-xs font-bold tracking-wider text-[var(--color-action)]">
                  {t("onboarding.step", { step: item.step })}
                </span>
                <h3 className="text-base font-bold font-display">
                  {t(`onboarding.${item.id}.title`)}
                </h3>
                <p className="text-sm text-[var(--color-text-muted)] leading-relaxed">
                  {t(`onboarding.${item.id}.detail`)}
                </p>
              </div>
            ))}
          </div>
        </section>

        {/* Registration Section */}
        <section id="register" className="scroll-mt-24 space-y-4 max-w-2xl">
          <BrandRegisterForm
            isAuthenticated={isAuthenticated}
            isBrandAccount={isBrandAccount}
            userName={userName}
          />
        </section>
      </main>
    </div>
  );
}
