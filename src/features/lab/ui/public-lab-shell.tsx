import { ArrowRight } from "lucide-react";
import { getTranslations } from "next-intl/server";
import Link from "next/link";
import type { ReactNode } from "react";

import { KNOWLEDGE_GUIDES } from "@/features/lab/model/guides-data";
import { LAB_EXERCISES_META } from "@/features/lab/model/lab-catalog";
import { LocaleToggle } from "@/shared/i18n/locale-toggle";
import { BrandMark } from "@/shared/ui/brand-mark";

const MACHINE_READABLE_FEEDS = [
  { href: "/knowledge.json", label: "knowledge.json" },
  { href: "/feed.xml", label: null },
  { href: "/llms.txt", label: "llms.txt" },
  { href: "/llms-full.txt", label: "llms-full.txt" },
] as const;

interface PublicLabShellProps {
  children: ReactNode;
}

async function PublicLabShell({ children }: PublicLabShellProps) {
  const t = await getTranslations("lab.shell");
  return (
    <div className="min-h-screen bg-[var(--color-canvas)] text-[var(--color-text)] font-sans">
      <header className="sticky top-0 z-40 border-b border-neutral-200 bg-white/95 backdrop-blur-sm">
        <div className="mx-auto flex min-h-16 max-w-6xl items-center justify-between gap-4 px-4 sm:px-6">
          <div className="flex items-center gap-6">
            <BrandMark href="/" />
            <nav aria-label={t("navAriaLabel")} className="hidden items-center gap-5 sm:flex">
              <Link
                className="text-sm font-medium text-neutral-700 hover:text-neutral-950"
                href="/"
                prefetch={false}
              >
                {t("nav.overview")}
              </Link>
              <Link
                className="text-sm font-medium text-neutral-700 hover:text-neutral-950"
                href="/lab"
                prefetch={false}
              >
                {t("nav.movementLab")}
              </Link>
              <Link
                className="text-sm font-medium text-neutral-700 hover:text-neutral-950"
                href="/lab/glossary"
                prefetch={false}
              >
                {t("nav.glossary")}
              </Link>
              <Link
                className="text-sm font-medium text-neutral-700 hover:text-neutral-950"
                href="/guides"
                prefetch={false}
              >
                {t("nav.guides")}
              </Link>
            </nav>
          </div>

          <div className="flex items-center gap-2">
            <LocaleToggle />
            <Link
              className="inline-flex min-h-11 items-center rounded-xl px-3.5 text-sm font-medium text-neutral-700 hover:bg-neutral-100"
              href="/login"
              prefetch={false}
            >
              {t("signIn")}
            </Link>
            <Link
              className="inline-flex min-h-11 items-center gap-1.5 rounded-xl bg-[var(--color-action)] px-4 text-sm font-semibold text-white hover:opacity-90"
              href="/login"
              prefetch={false}
            >
              <span>{t("startPlan")}</span>
              <ArrowRight aria-hidden="true" size={15} />
            </Link>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-4 py-10 sm:px-6 sm:py-14">{children}</main>

      <footer className="border-t border-neutral-200 bg-white">
        <div className="mx-auto max-w-6xl space-y-6 px-4 py-10 sm:px-6">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <BrandMark href="/" />
            <p className="text-xs text-neutral-600">{t("disclaimer")}</p>
          </div>

          <div className="grid gap-6 border-t border-neutral-100 pt-6 sm:grid-cols-2 lg:grid-cols-3">
            <div>
              <h2 className="text-xs font-semibold uppercase tracking-wider text-neutral-500">
                {t("footer.exercisesHeading")}
              </h2>
              <ul className="mt-3 grid grid-cols-2 gap-x-4 gap-y-2 text-sm">
                {LAB_EXERCISES_META.map((item) => (
                  <li key={item.slug}>
                    <Link
                      className="capitalize text-neutral-700 hover:text-[var(--color-action)] hover:underline"
                      href={`/lab/${item.slug}`}
                      prefetch={false}
                    >
                      {item.slug.replaceAll("-", " ")}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>

            <div>
              <h2 className="text-xs font-semibold uppercase tracking-wider text-neutral-500">
                {t("footer.guidesHeading")}
              </h2>
              <ul className="mt-3 space-y-2 text-sm">
                {KNOWLEDGE_GUIDES.map((guide) => (
                  <li key={guide.slug}>
                    <Link
                      className="text-neutral-700 hover:text-[var(--color-action)] hover:underline"
                      href={`/guides/${guide.slug}`}
                      prefetch={false}
                    >
                      {guide.title}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>

            <div>
              <h2 className="text-xs font-semibold uppercase tracking-wider text-neutral-500">
                {t("footer.platformHeading")}
              </h2>
              <ul className="mt-3 space-y-2 text-sm">
                <li>
                  <Link
                    className="text-neutral-700 hover:text-[var(--color-action)] hover:underline"
                    href="/lab"
                    prefetch={false}
                  >
                    {t("footer.labDirectory")}
                  </Link>
                </li>
                <li>
                  <Link
                    className="text-neutral-700 hover:text-[var(--color-action)] hover:underline"
                    href="/lab/glossary"
                    prefetch={false}
                  >
                    {t("footer.glossary")}
                  </Link>
                </li>
                <li>
                  <Link
                    className="text-neutral-700 hover:text-[var(--color-action)] hover:underline"
                    href="/guides"
                    prefetch={false}
                  >
                    {t("footer.guides")}
                  </Link>
                </li>
                {MACHINE_READABLE_FEEDS.map((feed) => (
                  <li key={feed.href}>
                    <Link
                      className="text-neutral-700 hover:text-[var(--color-action)] hover:underline"
                      href={feed.href}
                      prefetch={false}
                    >
                      {feed.label ?? t("footer.rssFeed")}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </div>
      </footer>
    </div>
  );
}

export { PublicLabShell };
