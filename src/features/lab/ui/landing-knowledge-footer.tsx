import { ArrowRight } from "lucide-react";
import { getTranslations } from "next-intl/server";
import Link from "next/link";

import { KNOWLEDGE_GUIDES } from "@/features/lab/model/guides-data";
import { LAB_EXERCISES_META } from "@/features/lab/model/lab-catalog";
import { LANDING_FAQS } from "@/features/lab/model/landing-faqs";
import { BrandMark } from "@/shared/ui/brand-mark";

const MACHINE_READABLE_FEEDS = [
  { href: "/feed.xml", label: "RSS" },
  { href: "/knowledge.json", label: "knowledge.json" },
  { href: "/llms-full.txt", label: "llms-full.txt" },
] as const;

async function LandingKnowledgeFooter() {
  const t = await getTranslations("landing.footer");
  return (
    <footer className="border-t border-neutral-200 bg-white">
      <div className="fl-container space-y-10 py-12">
        <section aria-labelledby="landing-faq-heading" className="space-y-4">
          <p className="fl-kicker">{t("faq.kicker")}</p>
          <h2
            className="font-display text-2xl font-bold tracking-tight text-neutral-900"
            id="landing-faq-heading"
          >
            {t("faq.heading")}
          </h2>
          <div className="grid gap-4 md:grid-cols-2">
            {LANDING_FAQS.map((faq) => (
              <article
                className="rounded-2xl border border-neutral-200 bg-[var(--color-canvas)] p-5"
                key={faq.question}
              >
                <h3 className="text-sm font-bold text-neutral-900">{faq.question}</h3>
                <p className="mt-1.5 text-sm leading-relaxed text-neutral-700">{faq.answer}</p>
              </article>
            ))}
          </div>
        </section>

        <div className="flex flex-wrap items-center justify-between gap-4 border-t border-neutral-100 pt-8">
          <div className="space-y-1">
            <p className="fl-kicker">{t("labBanner.kicker")}</p>
            <h2 className="font-display text-2xl font-bold tracking-tight text-neutral-900">
              {t("labBanner.heading")}
            </h2>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Link
              className="inline-flex min-h-11 items-center gap-1.5 rounded-xl border border-neutral-300 bg-white px-4 text-sm font-semibold text-neutral-900 hover:border-[var(--color-action)]"
              href="/lab/glossary"
            >
              <span>{t("labBanner.glossaryLink")}</span>
            </Link>
            <Link
              className="inline-flex min-h-11 items-center gap-1.5 rounded-xl border border-neutral-300 bg-white px-4 text-sm font-semibold text-neutral-900 hover:border-[var(--color-action)]"
              href="/lab"
            >
              <span>{t("labBanner.browseAllLink")}</span>
              <ArrowRight aria-hidden="true" size={15} />
            </Link>
          </div>
        </div>

        <div className="grid gap-8 border-t border-neutral-100 pt-8 md:grid-cols-3">
          <div className="md:col-span-2">
            <h3 className="font-mono text-xs font-semibold uppercase tracking-wider text-neutral-500">
              {t("specsHeading")}
            </h3>
            <ul className="mt-3 grid grid-cols-2 gap-x-6 gap-y-2 text-sm sm:grid-cols-3">
              {LAB_EXERCISES_META.map((item) => (
                <li key={item.slug}>
                  <Link
                    className="capitalize text-neutral-700 hover:text-[var(--color-action)] hover:underline"
                    href={`/lab/${item.slug}`}
                  >
                    {item.slug.replaceAll("-", " ")}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          <div>
            <h3 className="font-mono text-xs font-semibold uppercase tracking-wider text-neutral-500">
              {t("guidesHeading")}
            </h3>
            <ul className="mt-3 space-y-2 text-sm">
              {KNOWLEDGE_GUIDES.map((guide) => (
                <li key={guide.slug}>
                  <Link
                    className="text-neutral-700 hover:text-[var(--color-action)] hover:underline"
                    href={`/guides/${guide.slug}`}
                  >
                    {guide.title}
                  </Link>
                </li>
              ))}
              <li className="flex flex-wrap gap-3 pt-1 font-mono text-xs text-neutral-500">
                <Link className="hover:text-[var(--color-action)] hover:underline" href="/guides">
                  {t("allGuides")}
                </Link>
                {MACHINE_READABLE_FEEDS.map((feed) => (
                  <Link
                    className="hover:text-[var(--color-action)] hover:underline"
                    href={feed.href}
                    key={feed.href}
                    prefetch={false}
                  >
                    {feed.label}
                  </Link>
                ))}
              </li>
            </ul>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-4 border-t border-neutral-100 pt-6">
          <BrandMark href="/" />
          <p className="text-xs text-neutral-600">{t("disclaimer")}</p>
        </div>
      </div>
    </footer>
  );
}

export { LandingKnowledgeFooter };
