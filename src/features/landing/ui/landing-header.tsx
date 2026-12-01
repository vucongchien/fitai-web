import { ArrowRight } from "lucide-react";
import Link from "next/link";
import { createTranslator, type AbstractIntlMessages } from "next-intl";

import { LanguageTogglePill } from "@/shared/i18n/language-toggle-pill";
import { loadNamespaceMessages } from "@/shared/i18n/load-messages";
import { getRequestLocale } from "@/shared/i18n/server";
import { cn } from "@/shared/lib/cn";
import { BrandMark } from "@/shared/ui/brand-mark";
import { buttonVariants } from "@/shared/ui/button";
import { NAV_FORWARD } from "@/shared/ui/transition-types";

const HEADER_NAV_LINKS = [
  { href: "#movement-lab", key: "movementLab" },
  { href: "#adaptive-roadmap", key: "roadmap" },
  { href: "#body-evidence", key: "bodyMap" },
] as const;

export async function LandingHeader() {
  const locale = await getRequestLocale();
  const messages = await loadNamespaceMessages(locale, ["landing"]);
  const t = createTranslator({
    locale,
    messages: messages as AbstractIntlMessages,
    namespace: "landing",
  });

  return (
    <header className="fl-header">
      <div className="fl-container fl-header__inner">
        <BrandMark href="/" />

        <nav aria-label={t("header.navAriaLabel")} className="fl-header__nav">
          {HEADER_NAV_LINKS.map((item) => (
            <a className="fl-header__link min-h-12" href={item.href} key={item.href}>
              {t(`header.nav.${item.key}`)}
            </a>
          ))}
        </nav>

        <div className="fl-header__actions">
          <LanguageTogglePill className="shrink-0" />
          <Link
            className={cn(
              buttonVariants({ size: "medium", variant: "quiet" }),
              "min-h-11 px-2.5 sm:px-4 whitespace-nowrap shrink-0",
            )}
            href="/login"
            transitionTypes={NAV_FORWARD}
          >
            <span className="ui-button__label">{t("header.signIn")}</span>
          </Link>
          <Link
            className={cn(
              buttonVariants({ size: "medium", variant: "primary" }),
              "min-h-11 px-3 sm:px-4 whitespace-nowrap shrink-0",
            )}
            href="/home"
            transitionTypes={NAV_FORWARD}
          >
            <span className="ui-button__label">
              <span>{t("header.startTraining")}</span>
              <ArrowRight aria-hidden="true" size={16} />
            </span>
          </Link>
        </div>
      </div>
    </header>
  );
}
