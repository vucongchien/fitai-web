"use client";

import { useTranslations } from "next-intl";
import Link from "next/link";
import { Suspense } from "react";

import { isNavDestinationActive, NAV_DESTINATIONS } from "@/shared/config/navigation";
import { usePublicPathname } from "@/shared/i18n/use-public-pathname";
import { NAV_LATERAL } from "@/shared/ui/transition-types";

function BottomNavigationInner() {
  const t = useTranslations("common");
  const pathname = usePublicPathname();

  return (
    <nav aria-label={t("nav.primaryNavigation")} className="bottom-navigation md:hidden">
      {NAV_DESTINATIONS.map(({ href, icon: Icon, labelKey }) => {
        const label = t(`nav.${labelKey}`);
        const active = isNavDestinationActive(pathname, href);

        return (
          <Link
            aria-current={active ? "page" : undefined}
            aria-label={label}
            className="bottom-navigation__link"
            data-active={active || undefined}
            href={href}
            key={href}
            title={label}
            transitionTypes={NAV_LATERAL}
          >
            <Icon aria-hidden="true" size={20} strokeWidth={active ? 2.3 : 1.8} />
            <span className="bottom-navigation__label">{label}</span>
          </Link>
        );
      })}
    </nav>
  );
}

export function BottomNavigation() {
  const tNav = useTranslations("common.nav");
  return (
    <Suspense
      fallback={
        <nav aria-label={tNav("primaryNavigation")} className="bottom-navigation md:hidden" />
      }
    >
      <BottomNavigationInner />
    </Suspense>
  );
}
