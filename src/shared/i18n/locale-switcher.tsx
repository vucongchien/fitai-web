"use client";

import { Check } from "lucide-react";
import { useLocale } from "next-intl";
import { useTransition } from "react";

import { cn } from "@/shared/lib/cn";

import { setLocaleAction } from "./actions";
import { LOCALE_METADATA, SUPPORTED_LOCALES, type AppLocale } from "./config";

/** Settings radio list; reloads because the locale is the root layout's segment. */
export function LocaleSwitcher() {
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
    <fieldset
      disabled={isPending}
      aria-busy={isPending}
      className="rounded-2xl border border-neutral-200/90 bg-white shadow-2xs divide-y divide-neutral-200/80 overflow-hidden disabled:opacity-60"
    >
      <legend className="sr-only">Language</legend>
      {SUPPORTED_LOCALES.map((locale) => {
        const { nativeLabel, englishLabel } = LOCALE_METADATA[locale];
        const selected = current === locale;
        return (
          <label
            key={locale}
            className="flex items-center justify-between gap-4 px-5 py-4 cursor-pointer select-none transition-colors hover:bg-neutral-50 has-[:focus-visible]:bg-neutral-50"
          >
            <span className="min-w-0">
              <span lang={locale} className="block text-[16px] font-bold text-neutral-800 truncate">
                {nativeLabel}
              </span>
              {englishLabel !== nativeLabel && (
                <span className="block text-[13px] font-medium text-neutral-400 mt-0.5 truncate">
                  {englishLabel}
                </span>
              )}
            </span>
            <input
              type="radio"
              name="locale"
              value={locale}
              checked={selected}
              onChange={() => select(locale)}
              className="sr-only"
            />
            <Check
              aria-hidden="true"
              className={cn(
                "h-5 w-5 shrink-0 stroke-[2.5] text-[var(--color-action)]",
                !selected && "invisible",
              )}
            />
          </label>
        );
      })}
    </fieldset>
  );
}
