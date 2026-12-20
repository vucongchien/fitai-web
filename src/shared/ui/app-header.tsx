"use client";

import { ArrowLeft } from "lucide-react";
import { useTranslations } from "next-intl";
import Link from "next/link";

import { usePublicPathname } from "@/shared/i18n/use-public-pathname";
import { cn } from "@/shared/lib/cn";
import { BrandMark } from "@/shared/ui/brand-mark";
import { HeaderActions } from "@/shared/ui/header-actions";
import { appHeaderSlot } from "@/shared/ui/header-badge-slots";
import { NAV_BACK } from "@/shared/ui/transition-types";

export function AppHeader() {
  const t = useTranslations("common.header");
  const pathname = usePublicPathname();

  let backDestination: { href: string; label: string } | null = null;

  if (pathname?.startsWith("/nutrition/") && pathname !== "/nutrition") {
    backDestination = { href: "/nutrition", label: t("nutrition") };
  } else if (pathname?.startsWith("/challenge/") && pathname !== "/challenge") {
    backDestination = { href: "/challenge", label: t("soloChallenge") };
  } else if (
    (pathname?.startsWith("/roadmap/") && pathname !== "/roadmap") ||
    pathname === "/schedule" ||
    pathname?.startsWith("/schedule/")
  ) {
    backDestination = { href: "/roadmap", label: t("roadmap") };
  }

  return (
    <header
      data-desktop-hidden={!backDestination || undefined}
      className={cn("app-header", !backDestination && "md:hidden")}
    >
      {backDestination ? (
        <Link
          aria-label={t("backTo", { destination: backDestination.label })}
          className="app-header__back"
          href={backDestination.href}
          transitionTypes={NAV_BACK}
        >
          <ArrowLeft aria-hidden="true" size={18} />
          <span>{backDestination.label}</span>
        </Link>
      ) : (
        <BrandMark />
      )}
      <span aria-hidden="true" className="app-header__spacer" />
      <div ref={appHeaderSlot.ref} className="flex items-center gap-2 mr-2" />
      <HeaderActions
        search={
          pathname === "/community" ||
          pathname === "/profile" ||
          pathname === "/roadmap" ||
          pathname === "/nutrition" ||
          pathname?.startsWith("/nutrition/") ||
          pathname === "/challenge" ||
          pathname?.startsWith("/challenge/")
            ? null
            : undefined
        }
      />
    </header>
  );
}
