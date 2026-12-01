import { ArrowRight } from "lucide-react";
import Link from "next/link";
import { createTranslator, type AbstractIntlMessages } from "next-intl";

import { KNOWLEDGE_GUIDES } from "@/features/lab/model/guides-data";
import { LAB_EXERCISES_META } from "@/features/lab/model/lab-catalog";
import { loadNamespaceMessages } from "@/shared/i18n/load-messages";
import { getRequestLocale } from "@/shared/i18n/server";
import { BrandMark } from "@/shared/ui/brand-mark";

const LANDING_FAQ_KEYS = ["freePlan", "privacy", "exercises", "missedOrPain"] as const;

async function LandingKnowledgeFooter() {
  const locale = await getRequestLocale();
  const messages = await loadNamespaceMessages(locale, ["landing"]);
  const t = createTranslator({
    locale,
    messages: messages as AbstractIntlMessages,
    namespace: "landing",
  });

  return (
    <footer className="border-t border-neutral-200 bg-white">
      <div className="fl-container space-y-10 py-12">
        <section aria-labelledby="landing-faq-heading" className="space-y-4">
          <p className="fl-kicker">{t("footer.faq.kicker")}</p>
          <h2
            className="font-display text-2xl font-bold tracking-tight text-neutral-900"
            id="landing-faq-heading"
          >
            {t("footer.faq.heading")}
          </h2>
          <div className="grid gap-4 md:grid-cols-2">
            {LANDING_FAQ_KEYS.map((key) => (
              <article
                className="rounded-2xl border border-neutral-200 bg-[var(--color-canvas)] p-5"
                key={key}
              >
                <h3 className="text-sm font-bold text-neutral-900">
                  {t(`footer.faq.items.${key}.question`)}
                </h3>
                <p className="mt-1.5 text-sm leading-relaxed text-neutral-700">
                  {t(`footer.faq.items.${key}.answer`)}
                </p>
              </article>
            ))}
          </div>
        </section>

        <div className="flex flex-wrap items-center justify-between gap-4 border-t border-neutral-100 pt-8">
          <div className="space-y-1">
            <p className="fl-kicker">{t("footer.labBanner.kicker")}</p>
            <h2 className="font-display text-2xl font-bold tracking-tight text-neutral-900">
              {t("footer.labBanner.heading")}
            </h2>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Link
              className="inline-flex min-h-11 items-center gap-1.5 rounded-xl border border-neutral-300 bg-white px-4 text-sm font-semibold text-neutral-900 hover:border-[var(--color-action)]"
              href="/lab/glossary"
            >
              <span>{t("footer.labBanner.glossaryLink")}</span>
            </Link>
            <Link
              className="inline-flex min-h-11 items-center gap-1.5 rounded-xl border border-neutral-300 bg-white px-4 text-sm font-semibold text-neutral-900 hover:border-[var(--color-action)]"
              href="/lab"
            >
              <span>{t("footer.labBanner.browseAllLink")}</span>
              <ArrowRight aria-hidden="true" size={15} />
            </Link>
          </div>
        </div>

        <div className="grid gap-8 border-t border-neutral-100 pt-8 md:grid-cols-3">
          <div className="md:col-span-2">
            <h3 className="font-mono text-xs font-semibold uppercase tracking-wider text-neutral-500">
              {t("footer.specsHeading")}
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
              {t("footer.guidesHeading")}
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
                  {t("footer.allGuides")}
                </Link>
                <Link
                  className="hover:text-[var(--color-action)] hover:underline"
                  href="/feed.xml"
                  prefetch={false}
                >
                  RSS
                </Link>
                <Link
                  className="hover:text-[var(--color-action)] hover:underline"
                  href="/knowledge.json"
                  prefetch={false}
                >
                  knowledge.json
                </Link>
                <Link
                  className="hover:text-[var(--color-action)] hover:underline"
                  href="/llms-full.txt"
                  prefetch={false}
                >
                  llms-full.txt
                </Link>
              </li>
            </ul>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-4 border-t border-neutral-100 pt-6">
          <BrandMark href="/" />
          <p className="text-xs text-neutral-600">{t("footer.disclaimer")}</p>
        </div>
      </div>
    </footer>
  );
}

export { LandingKnowledgeFooter };
