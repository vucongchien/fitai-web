"use client";

import { useTranslations } from "next-intl";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Suspense } from "react";

import { isNavDestinationActive, NAV_DESTINATIONS } from "@/shared/config/navigation";
import { NAV_LATERAL } from "@/shared/ui/transition-types";

function BottomNavigationInner() {
  const pathname = usePathname();
  const t = useTranslations("common.nav");

  return (
    <nav aria-label={t("primaryNavigation")} className="bottom-navigation md:hidden">
      {NAV_DESTINATIONS.map(({ href, icon: Icon, labelKey }) => {
        const active = isNavDestinationActive(pathname, href);
        const localizedLabel = t(labelKey);

        return (
          <Link
            aria-current={active ? "page" : undefined}
            aria-label={localizedLabel}
            className="bottom-navigation__link"
            data-active={active || undefined}
            href={href}
            key={href}
            title={localizedLabel}
            transitionTypes={NAV_LATERAL}
          >
            <Icon aria-hidden="true" size={20} strokeWidth={active ? 2.3 : 1.8} />
            <span className="bottom-navigation__label">{localizedLabel}</span>
          </Link>
        );
      })}
    </nav>
  );
}

export function BottomNavigation() {
  return (
    <Suspense
      fallback={<nav aria-label="Primary navigation" className="bottom-navigation md:hidden" />}
    >
      <BottomNavigationInner />
    </Suspense>
  );
}
