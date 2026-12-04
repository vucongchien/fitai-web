"use client";

import { useLocale } from "next-intl";
import { useTransition } from "react";

import { cn } from "@/shared/lib/cn";

import { setLocaleAction } from "./actions";
import { LOCALE_METADATA, SUPPORTED_LOCALES, isAppLocale, type AppLocale } from "./config";

interface LocaleSwitcherProps {
  className?: string;
}

/** Language toggle; reloads the page because the locale is the root layout's segment. */
export function LocaleSwitcher({ className }: LocaleSwitcherProps) {
  const current = useLocale();
  const [isPending, startTransition] = useTransition();

  const select = (locale: AppLocale) => {
    if (isPending || locale === current) {
      return;
    }
    startTransition(async () => {
      if (await setLocaleAction(locale)) {
        window.location.reload();
      }
    });
  };

  return (
    <div
      role="group"
      aria-label="Language"
      className={cn("inline-flex items-center gap-0.5 rounded-full border p-0.5", className)}
    >
      {SUPPORTED_LOCALES.map((locale) => {
        const active = isAppLocale(current) && current === locale;
        return (
          <button
            key={locale}
            type="button"
            lang={locale}
            disabled={isPending}
            aria-pressed={active}
            onClick={() => select(locale)}
            className={cn(
              "rounded-full px-2.5 py-1 text-xs font-bold uppercase disabled:opacity-60",
              active ? "bg-neutral-900 text-white" : "text-neutral-500 hover:text-neutral-900",
            )}
          >
            <span aria-hidden="true">{locale}</span>
            <span className="sr-only">{LOCALE_METADATA[locale].nativeLabel}</span>
          </button>
        );
      })}
    </div>
  );
}
