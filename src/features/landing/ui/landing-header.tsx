import { ArrowRight } from "lucide-react";
import { getTranslations } from "next-intl/server";
import Link from "next/link";

import type { LandingViewer } from "@/features/landing/model/landing-viewer";
import { LocaleToggle } from "@/shared/i18n/locale-toggle";
import { cn } from "@/shared/lib/cn";
import { BrandMark } from "@/shared/ui/brand-mark";
import { buttonVariants } from "@/shared/ui/button";
import { NAV_FORWARD } from "@/shared/ui/transition-types";

const HEADER_NAV_LINKS = [
  { href: "#movement-lab", key: "movementLab" },
  { href: "#adaptive-roadmap", key: "roadmap" },
  { href: "#body-evidence", key: "bodyMap" },
] as const;

export async function LandingHeader({ viewer }: { viewer: LandingViewer }) {
  const t = await getTranslations("landing.header");
  return (
    <header className="fl-header">
      <div className="fl-container fl-header__inner">
        <BrandMark href="/" />

        <nav aria-label={t("navAriaLabel")} className="fl-header__nav">
          {HEADER_NAV_LINKS.map((item) => (
            <a className="fl-header__link min-h-12" href={item.href} key={item.href}>
              {t(`nav.${item.key}`)}
            </a>
          ))}
        </nav>

        <div className="fl-header__actions">
          <LocaleToggle />
          {viewer ? (
            <>
              {viewer.name ? (
                <span className="hidden text-sm text-[var(--color-text-muted)] sm:inline">
                  {t("greeting", { name: viewer.name })}
                </span>
              ) : null}
              <Link
                className={cn(
                  buttonVariants({ size: "medium", variant: "primary" }),
                  "min-h-12 px-3 sm:px-4",
                )}
                href="/home"
                transitionTypes={NAV_FORWARD}
              >
                <span className="ui-button__label">
                  <span>{t("openApp")}</span>
                  <ArrowRight aria-hidden="true" size={16} />
                </span>
              </Link>
            </>
          ) : (
            <>
              <Link
                className={cn(
                  buttonVariants({ size: "medium", variant: "quiet" }),
                  "min-h-12 px-3 sm:px-4",
                )}
                href="/login"
                transitionTypes={NAV_FORWARD}
              >
                <span className="ui-button__label">{t("signIn")}</span>
              </Link>
              <Link
                className={cn(
                  buttonVariants({ size: "medium", variant: "primary" }),
                  "min-h-12 px-3 sm:px-4",
                )}
                href="/home"
                prefetch={false}
                transitionTypes={NAV_FORWARD}
              >
                <span className="ui-button__label">
                  <span>{t("startTraining")}</span>
                  <ArrowRight aria-hidden="true" size={16} />
                </span>
              </Link>
            </>
          )}
        </div>
      </div>
    </header>
  );
}
